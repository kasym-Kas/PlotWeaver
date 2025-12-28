from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'plotweaver')]

# JWT Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'plotweaver-secret-key-2024-super-secure')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI(title="PlotWeaver API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    username: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    avatar: Optional[str] = None
    bio: Optional[str] = None
    created_at: datetime

class UserUpdate(BaseModel):
    username: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class BookCreate(BaseModel):
    title: str
    description: str
    genre: str
    content: str
    allow_continuation: bool = True

class BookUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    genre: Optional[str] = None
    content: Optional[str] = None
    allow_continuation: Optional[bool] = None

class BookResponse(BaseModel):
    id: str
    title: str
    description: str
    genre: str
    content: str
    author_id: str
    author_name: str
    co_authors: List[dict] = []
    allow_continuation: bool
    likes_count: int = 0
    comments_count: int = 0
    created_at: datetime
    updated_at: datetime
    is_liked: bool = False

class ContinuationCreate(BaseModel):
    content: str

class CommentCreate(BaseModel):
    text: str

class CommentResponse(BaseModel):
    id: str
    book_id: str
    user_id: str
    username: str
    avatar: Optional[str] = None
    text: str
    created_at: datetime

# ===================== HELPER FUNCTIONS =====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_optional_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))):
    if credentials is None:
        return None
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id:
            user = await db.users.find_one({"_id": ObjectId(user_id)})
            return user
    except:
        pass
    return None

def user_to_response(user: dict) -> UserResponse:
    return UserResponse(
        id=str(user["_id"]),
        email=user["email"],
        username=user["username"],
        avatar=user.get("avatar"),
        bio=user.get("bio"),
        created_at=user.get("created_at", datetime.utcnow())
    )

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Check username
    existing_username = await db.users.find_one({"username": user_data.username})
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Create user
    user_dict = {
        "email": user_data.email,
        "password_hash": get_password_hash(user_data.password),
        "username": user_data.username,
        "avatar": None,
        "bio": None,
        "created_at": datetime.utcnow()
    }
    
    result = await db.users.insert_one(user_dict)
    user_dict["_id"] = result.inserted_id
    
    # Generate token
    token = create_access_token({"sub": str(result.inserted_id)})
    
    return TokenResponse(
        access_token=token,
        user=user_to_response(user_dict)
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token({"sub": str(user["_id"])})
    
    return TokenResponse(
        access_token=token,
        user=user_to_response(user)
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return user_to_response(current_user)

# ===================== USER ROUTES =====================

@api_router.get("/users/{user_id}", response_model=UserResponse)
async def get_user(user_id: str):
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user_to_response(user)
    except:
        raise HTTPException(status_code=404, detail="User not found")

@api_router.put("/users/me", response_model=UserResponse)
async def update_user(update_data: UserUpdate, current_user: dict = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    
    if update_dict:
        await db.users.update_one(
            {"_id": current_user["_id"]},
            {"$set": update_dict}
        )
    
    updated_user = await db.users.find_one({"_id": current_user["_id"]})
    return user_to_response(updated_user)

# ===================== BOOK ROUTES =====================

GENRES = ["Fantasy", "Science Fiction", "Romance", "Mystery", "Thriller", "Horror", "Drama", "Adventure", "Comedy", "Poetry"]

@api_router.get("/genres")
async def get_genres():
    return {"genres": GENRES}

@api_router.get("/books")
async def get_books(
    genre: Optional[str] = None,
    search: Optional[str] = None,
    author_id: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    query = {}
    
    if genre:
        query["genre"] = genre
    if author_id:
        try:
            query["$or"] = [
                {"author_id": ObjectId(author_id)},
                {"co_authors.id": author_id}
            ]
        except:
            pass
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    skip = (page - 1) * limit
    cursor = db.books.find(query).sort("created_at", -1).skip(skip).limit(limit)
    books = await cursor.to_list(limit)
    
    # Get user liked books
    liked_book_ids = set()
    if current_user:
        likes = await db.likes.find({"user_id": current_user["_id"]}).to_list(1000)
        liked_book_ids = {str(like["book_id"]) for like in likes}
    
    result = []
    for book in books:
        # Get author info
        author = await db.users.find_one({"_id": book["author_id"]})
        author_name = author["username"] if author else "Unknown"
        
        # Get comments count
        comments_count = await db.comments.count_documents({"book_id": book["_id"]})
        
        result.append(BookResponse(
            id=str(book["_id"]),
            title=book["title"],
            description=book["description"],
            genre=book["genre"],
            content=book["content"],
            author_id=str(book["author_id"]),
            author_name=author_name,
            co_authors=book.get("co_authors", []),
            allow_continuation=book.get("allow_continuation", True),
            likes_count=book.get("likes_count", 0),
            comments_count=comments_count,
            created_at=book.get("created_at", datetime.utcnow()),
            updated_at=book.get("updated_at", datetime.utcnow()),
            is_liked=str(book["_id"]) in liked_book_ids
        ))
    
    total = await db.books.count_documents(query)
    
    return {"books": [b.dict() for b in result], "total": total, "page": page, "limit": limit}

@api_router.get("/books/{book_id}", response_model=BookResponse)
async def get_book(book_id: str, current_user: Optional[dict] = Depends(get_optional_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        author = await db.users.find_one({"_id": book["author_id"]})
        author_name = author["username"] if author else "Unknown"
        
        # Check if liked
        is_liked = False
        if current_user:
            like = await db.likes.find_one({"book_id": book["_id"], "user_id": current_user["_id"]})
            is_liked = like is not None
        
        comments_count = await db.comments.count_documents({"book_id": book["_id"]})
        
        return BookResponse(
            id=str(book["_id"]),
            title=book["title"],
            description=book["description"],
            genre=book["genre"],
            content=book["content"],
            author_id=str(book["author_id"]),
            author_name=author_name,
            co_authors=book.get("co_authors", []),
            allow_continuation=book.get("allow_continuation", True),
            likes_count=book.get("likes_count", 0),
            comments_count=comments_count,
            created_at=book.get("created_at", datetime.utcnow()),
            updated_at=book.get("updated_at", datetime.utcnow()),
            is_liked=is_liked
        )
    except Exception as e:
        logger.error(f"Error getting book: {e}")
        raise HTTPException(status_code=404, detail="Book not found")

@api_router.post("/books", response_model=BookResponse)
async def create_book(book_data: BookCreate, current_user: dict = Depends(get_current_user)):
    book_dict = {
        "title": book_data.title,
        "description": book_data.description,
        "genre": book_data.genre,
        "content": book_data.content,
        "author_id": current_user["_id"],
        "co_authors": [],
        "allow_continuation": book_data.allow_continuation,
        "likes_count": 0,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = await db.books.insert_one(book_dict)
    book_dict["_id"] = result.inserted_id
    
    return BookResponse(
        id=str(result.inserted_id),
        title=book_dict["title"],
        description=book_dict["description"],
        genre=book_dict["genre"],
        content=book_dict["content"],
        author_id=str(current_user["_id"]),
        author_name=current_user["username"],
        co_authors=[],
        allow_continuation=book_dict["allow_continuation"],
        likes_count=0,
        comments_count=0,
        created_at=book_dict["created_at"],
        updated_at=book_dict["updated_at"],
        is_liked=False
    )

@api_router.put("/books/{book_id}", response_model=BookResponse)
async def update_book(book_id: str, book_data: BookUpdate, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        # Check ownership
        if book["author_id"] != current_user["_id"]:
            # Check if co-author
            is_coauthor = any(ca["id"] == str(current_user["_id"]) for ca in book.get("co_authors", []))
            if not is_coauthor:
                raise HTTPException(status_code=403, detail="Not authorized to edit this book")
        
        update_dict = {k: v for k, v in book_data.dict().items() if v is not None}
        update_dict["updated_at"] = datetime.utcnow()
        
        await db.books.update_one({"_id": ObjectId(book_id)}, {"$set": update_dict})
        
        updated_book = await db.books.find_one({"_id": ObjectId(book_id)})
        author = await db.users.find_one({"_id": updated_book["author_id"]})
        
        comments_count = await db.comments.count_documents({"book_id": updated_book["_id"]})
        
        return BookResponse(
            id=str(updated_book["_id"]),
            title=updated_book["title"],
            description=updated_book["description"],
            genre=updated_book["genre"],
            content=updated_book["content"],
            author_id=str(updated_book["author_id"]),
            author_name=author["username"] if author else "Unknown",
            co_authors=updated_book.get("co_authors", []),
            allow_continuation=updated_book.get("allow_continuation", True),
            likes_count=updated_book.get("likes_count", 0),
            comments_count=comments_count,
            created_at=updated_book.get("created_at", datetime.utcnow()),
            updated_at=updated_book["updated_at"],
            is_liked=False
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating book: {e}")
        raise HTTPException(status_code=500, detail="Error updating book")

@api_router.delete("/books/{book_id}")
async def delete_book(book_id: str, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        if book["author_id"] != current_user["_id"]:
            raise HTTPException(status_code=403, detail="Not authorized to delete this book")
        
        await db.books.delete_one({"_id": ObjectId(book_id)})
        await db.comments.delete_many({"book_id": ObjectId(book_id)})
        await db.likes.delete_many({"book_id": ObjectId(book_id)})
        
        return {"message": "Book deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting book: {e}")
        raise HTTPException(status_code=500, detail="Error deleting book")

# ===================== CONTINUATION ROUTES =====================

@api_router.post("/books/{book_id}/continue", response_model=BookResponse)
async def continue_book(book_id: str, continuation: ContinuationCreate, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        if not book.get("allow_continuation", True):
            raise HTTPException(status_code=403, detail="This book does not allow continuations")
        
        # Check if user is already author or co-author
        is_author = book["author_id"] == current_user["_id"]
        is_coauthor = any(ca["id"] == str(current_user["_id"]) for ca in book.get("co_authors", []))
        
        # Add continuation to content
        new_content = book["content"] + "\n\n---\n\n" + continuation.content
        
        update_data = {
            "content": new_content,
            "updated_at": datetime.utcnow()
        }
        
        # Add as co-author if not already
        if not is_author and not is_coauthor:
            co_author = {
                "id": str(current_user["_id"]),
                "username": current_user["username"],
                "added_at": datetime.utcnow().isoformat()
            }
            update_data["$push"] = {"co_authors": co_author}
            await db.books.update_one(
                {"_id": ObjectId(book_id)},
                {"$set": {"content": new_content, "updated_at": datetime.utcnow()}, "$push": {"co_authors": co_author}}
            )
        else:
            await db.books.update_one(
                {"_id": ObjectId(book_id)},
                {"$set": update_data}
            )
        
        # Return updated book
        updated_book = await db.books.find_one({"_id": ObjectId(book_id)})
        author = await db.users.find_one({"_id": updated_book["author_id"]})
        comments_count = await db.comments.count_documents({"book_id": updated_book["_id"]})
        
        return BookResponse(
            id=str(updated_book["_id"]),
            title=updated_book["title"],
            description=updated_book["description"],
            genre=updated_book["genre"],
            content=updated_book["content"],
            author_id=str(updated_book["author_id"]),
            author_name=author["username"] if author else "Unknown",
            co_authors=updated_book.get("co_authors", []),
            allow_continuation=updated_book.get("allow_continuation", True),
            likes_count=updated_book.get("likes_count", 0),
            comments_count=comments_count,
            created_at=updated_book.get("created_at", datetime.utcnow()),
            updated_at=updated_book["updated_at"],
            is_liked=False
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error continuing book: {e}")
        raise HTTPException(status_code=500, detail="Error continuing book")

# ===================== LIKE ROUTES =====================

@api_router.post("/books/{book_id}/like")
async def like_book(book_id: str, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        # Check if already liked
        existing = await db.likes.find_one({"book_id": ObjectId(book_id), "user_id": current_user["_id"]})
        if existing:
            raise HTTPException(status_code=400, detail="Already liked")
        
        # Add like
        await db.likes.insert_one({
            "book_id": ObjectId(book_id),
            "user_id": current_user["_id"],
            "created_at": datetime.utcnow()
        })
        
        # Update likes count
        await db.books.update_one({"_id": ObjectId(book_id)}, {"$inc": {"likes_count": 1}})
        
        return {"message": "Book liked", "likes_count": book.get("likes_count", 0) + 1}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error liking book: {e}")
        raise HTTPException(status_code=500, detail="Error liking book")

@api_router.delete("/books/{book_id}/like")
async def unlike_book(book_id: str, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        # Remove like
        result = await db.likes.delete_one({"book_id": ObjectId(book_id), "user_id": current_user["_id"]})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=400, detail="Not liked")
        
        # Update likes count
        await db.books.update_one({"_id": ObjectId(book_id)}, {"$inc": {"likes_count": -1}})
        
        return {"message": "Like removed", "likes_count": max(0, book.get("likes_count", 1) - 1)}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error unliking book: {e}")
        raise HTTPException(status_code=500, detail="Error unliking book")

# ===================== COMMENT ROUTES =====================

@api_router.get("/books/{book_id}/comments")
async def get_comments(book_id: str, page: int = 1, limit: int = 20):
    try:
        skip = (page - 1) * limit
        cursor = db.comments.find({"book_id": ObjectId(book_id)}).sort("created_at", -1).skip(skip).limit(limit)
        comments = await cursor.to_list(limit)
        
        result = []
        for comment in comments:
            user = await db.users.find_one({"_id": comment["user_id"]})
            result.append(CommentResponse(
                id=str(comment["_id"]),
                book_id=str(comment["book_id"]),
                user_id=str(comment["user_id"]),
                username=user["username"] if user else "Unknown",
                avatar=user.get("avatar") if user else None,
                text=comment["text"],
                created_at=comment.get("created_at", datetime.utcnow())
            ))
        
        total = await db.comments.count_documents({"book_id": ObjectId(book_id)})
        
        return {"comments": [c.dict() for c in result], "total": total}
    except Exception as e:
        logger.error(f"Error getting comments: {e}")
        return {"comments": [], "total": 0}

@api_router.post("/books/{book_id}/comments", response_model=CommentResponse)
async def create_comment(book_id: str, comment_data: CommentCreate, current_user: dict = Depends(get_current_user)):
    try:
        book = await db.books.find_one({"_id": ObjectId(book_id)})
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        
        comment = {
            "book_id": ObjectId(book_id),
            "user_id": current_user["_id"],
            "text": comment_data.text,
            "created_at": datetime.utcnow()
        }
        
        result = await db.comments.insert_one(comment)
        
        return CommentResponse(
            id=str(result.inserted_id),
            book_id=book_id,
            user_id=str(current_user["_id"]),
            username=current_user["username"],
            avatar=current_user.get("avatar"),
            text=comment_data.text,
            created_at=comment["created_at"]
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating comment: {e}")
        raise HTTPException(status_code=500, detail="Error creating comment")

@api_router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, current_user: dict = Depends(get_current_user)):
    try:
        comment = await db.comments.find_one({"_id": ObjectId(comment_id)})
        if not comment:
            raise HTTPException(status_code=404, detail="Comment not found")
        
        if comment["user_id"] != current_user["_id"]:
            raise HTTPException(status_code=403, detail="Not authorized")
        
        await db.comments.delete_one({"_id": ObjectId(comment_id)})
        return {"message": "Comment deleted"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting comment: {e}")
        raise HTTPException(status_code=500, detail="Error deleting comment")

# ===================== ROOT ROUTE =====================

@api_router.get("/")
async def root():
    return {"message": "PlotWeaver API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
