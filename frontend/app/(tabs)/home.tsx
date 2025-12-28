import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SIZES, SPACING, GENRES } from '../../src/constants/theme';
import BookCard from '../../src/components/BookCard';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Book {
  id: string;
  title: string;
  description: string;
  genre: string;
  content: string;
  author_id: string;
  author_name: string;
  co_authors: { id: string; username: string }[];
  allow_continuation: boolean;
  likes_count: number;
  comments_count: number;
  created_at: string;
  is_liked: boolean;
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);

  const fetchBooks = useCallback(async () => {
    try {
      const params: any = {};
      if (selectedGenre) {
        params.genre = selectedGenre;
      }
      
      const headers: any = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const response = await axios.get(`${API_URL}/api/books`, { params, headers });
      setBooks(response.data.books || []);
    } catch (error) {
      console.error('Error fetching books:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedGenre, token]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchBooks();
  };

  const handleLike = async (bookId: string, isLiked: boolean) => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    
    try {
      if (isLiked) {
        await axios.delete(`${API_URL}/api/books/${bookId}/like`, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${API_URL}/api/books/${bookId}/like`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      setBooks(books.map(book => {
        if (book.id === bookId) {
          return {
            ...book,
            is_liked: !isLiked,
            likes_count: isLiked ? book.likes_count - 1 : book.likes_count + 1
          };
        }
        return book;
      }));
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {user ? `Привет, ${user.username}!` : 'Добро пожаловать!'}
          </Text>
          <Text style={styles.subtitle}>Откройте новые истории</Text>
        </View>
        <TouchableOpacity style={styles.notificationButton}>
          <Ionicons name="notifications-outline" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Genre filter */}
      <View style={styles.genreContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.genreScroll}
        >
          <TouchableOpacity
            style={[
              styles.genreChip,
              !selectedGenre && styles.genreChipActive
            ]}
            onPress={() => setSelectedGenre(null)}
          >
            <Text style={[
              styles.genreChipText,
              !selectedGenre && styles.genreChipTextActive
            ]}>Все</Text>
          </TouchableOpacity>
          {GENRES.map((genre) => (
            <TouchableOpacity
              key={genre.id}
              style={[
                styles.genreChip,
                selectedGenre === genre.name && styles.genreChipActive
              ]}
              onPress={() => setSelectedGenre(genre.name)}
            >
              <Text style={[
                styles.genreChipText,
                selectedGenre === genre.name && styles.genreChipTextActive
              ]}>{genre.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Books list */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.booksList}
          contentContainerStyle={styles.booksContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
            />
          }
        >
          {books.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="book-outline" size={64} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>Книг пока нет</Text>
              <Text style={styles.emptySubtext}>Станьте первым автором!</Text>
              <TouchableOpacity
                style={styles.writeButton}
                onPress={() => router.push('/(tabs)/write')}
              >
                <Text style={styles.writeButtonText}>Написать книгу</Text>
              </TouchableOpacity>
            </View>
          ) : (
            books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onPress={() => router.push(`/book/${book.id}`)}
                onLike={() => handleLike(book.id, book.is_liked)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.base,
  },
  greeting: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  genreContainer: {
    marginBottom: SPACING.base,
  },
  genreScroll: {
    paddingHorizontal: SPACING.xl,
    gap: SPACING.sm,
  },
  genreChip: {
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  genreChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  genreChipText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  genreChipTextActive: {
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  booksList: {
    flex: 1,
  },
  booksContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 100,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: SIZES.xl,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginTop: SPACING.base,
  },
  emptySubtext: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
  writeButton: {
    marginTop: SPACING.xl,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: 12,
  },
  writeButtonText: {
    fontSize: SIZES.base,
    color: '#fff',
    fontWeight: '600',
  },
});
