import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SIZES, SPACING } from '../../src/constants/theme';
import { Image } from 'expo-image';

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

interface Comment {
  id: string;
  book_id: string;
  user_id: string;
  username: string;
  avatar?: string;
  text: string;
  created_at: string;
}

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  
  const [book, setBook] = useState<Book | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [showContinuation, setShowContinuation] = useState(false);
  const [continuation, setContinuation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchBook = useCallback(async () => {
    try {
      const headers: any = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      const [bookRes, commentsRes] = await Promise.all([
        axios.get(`${API_URL}/api/books/${id}`, { headers }),
        axios.get(`${API_URL}/api/books/${id}/comments`),
      ]);
      
      setBook(bookRes.data);
      setComments(commentsRes.data.comments || []);
    } catch (error) {
      console.error('Error fetching book:', error);
      Alert.alert('Ошибка', 'Не удалось загрузить книгу');
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    fetchBook();
  }, [fetchBook]);

  const handleLike = async () => {
    if (!token || !book) {
      router.push('/(auth)/login');
      return;
    }
    
    try {
      if (book.is_liked) {
        await axios.delete(`${API_URL}/api/books/${id}/like`, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${API_URL}/api/books/${id}/like`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      setBook({
        ...book,
        is_liked: !book.is_liked,
        likes_count: book.is_liked ? book.likes_count - 1 : book.likes_count + 1
      });
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const handleComment = async () => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    
    if (!newComment.trim()) return;
    
    try {
      const response = await axios.post(
        `${API_URL}/api/books/${id}/comments`,
        { text: newComment.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setComments([response.data, ...comments]);
      setNewComment('');
    } catch (error) {
      console.error('Error posting comment:', error);
      Alert.alert('Ошибка', 'Не удалось добавить комментарий');
    }
  };

  const handleContinue = async () => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    
    if (!continuation.trim()) {
      Alert.alert('Ошибка', 'Напишите продолжение');
      return;
    }
    
    setSubmitting(true);
    try {
      const response = await axios.post(
        `${API_URL}/api/books/${id}/continue`,
        { content: continuation.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setBook(response.data);
      setContinuation('');
      setShowContinuation(false);
      Alert.alert('Успех!', 'Вы стали соавтором этой книги!');
    } catch (error: any) {
      console.error('Error continuing book:', error);
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось добавить продолжение');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Удалить книгу?', 'Это действие нельзя отменить', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await axios.delete(`${API_URL}/api/books/${id}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            router.back();
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось удалить книгу');
          }
        },
      },
    ]);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const isAuthor = user && book && book.author_id === user.id;
  const isCoAuthor = user && book && book.co_authors?.some(ca => ca.id === user.id);

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!book) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <Text style={styles.errorText}>Книга не найдена</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerActions}>
          {(isAuthor || isCoAuthor) && (
            <TouchableOpacity style={styles.headerButton}>
              <Ionicons name="create-outline" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          )}
          {isAuthor && (
            <TouchableOpacity style={styles.headerButton} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={22} color={COLORS.error} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Book info */}
        <View style={styles.bookInfo}>
          <View style={styles.genreBadge}>
            <Text style={styles.genreText}>{book.genre}</Text>
          </View>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.description}>{book.description}</Text>
          
          {/* Author */}
          <View style={styles.authorSection}>
            <View style={styles.authorAvatar}>
              <Ionicons name="person" size={16} color={COLORS.textSecondary} />
            </View>
            <View style={styles.authorInfo}>
              <Text style={styles.authorLabel}>Автор</Text>
              <Text style={styles.authorName}>{book.author_name}</Text>
            </View>
            {book.co_authors && book.co_authors.length > 0 && (
              <View style={styles.coAuthorsChip}>
                <Ionicons name="people" size={14} color={COLORS.primary} />
                <Text style={styles.coAuthorsText}>+{book.co_authors.length}</Text>
              </View>
            )}
          </View>

          {/* Co-authors list */}
          {book.co_authors && book.co_authors.length > 0 && (
            <View style={styles.coAuthorsList}>
              <Text style={styles.coAuthorsLabel}>Соавторы:</Text>
              <Text style={styles.coAuthorsNames}>
                {book.co_authors.map(ca => ca.username).join(', ')}
              </Text>
            </View>
          )}

          {/* Stats */}
          <View style={styles.statsRow}>
            <TouchableOpacity style={styles.statButton} onPress={handleLike}>
              <Ionicons
                name={book.is_liked ? 'heart' : 'heart-outline'}
                size={24}
                color={book.is_liked ? COLORS.secondary : COLORS.textSecondary}
              />
              <Text style={[
                styles.statText,
                book.is_liked && { color: COLORS.secondary }
              ]}>{book.likes_count}</Text>
            </TouchableOpacity>
            <View style={styles.statButton}>
              <Ionicons name="chatbubble-outline" size={22} color={COLORS.textSecondary} />
              <Text style={styles.statText}>{comments.length}</Text>
            </View>
            <View style={styles.statButton}>
              <Ionicons name="calendar-outline" size={22} color={COLORS.textSecondary} />
              <Text style={styles.statText}>{formatDate(book.created_at)}</Text>
            </View>
          </View>
        </View>

        {/* Content */}
        <View style={styles.contentSection}>
          <Text style={styles.contentTitle}>Текст</Text>
          <Text style={styles.content}>{book.content}</Text>
        </View>

        {/* Continue button */}
        {book.allow_continuation && !isAuthor && (
          <TouchableOpacity
            style={styles.continueButton}
            onPress={() => {
              if (!token) {
                router.push('/(auth)/login');
                return;
              }
              setShowContinuation(!showContinuation);
            }}
          >
            <Ionicons name="git-branch-outline" size={20} color={COLORS.success} />
            <Text style={styles.continueButtonText}>
              {showContinuation ? 'Скрыть' : 'Продолжить историю'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Continuation input */}
        {showContinuation && (
          <View style={styles.continuationSection}>
            <TextInput
              style={styles.continuationInput}
              placeholder="Напишите ваше продолжение..."
              placeholderTextColor={COLORS.textMuted}
              value={continuation}
              onChangeText={setContinuation}
              multiline
              textAlignVertical="top"
            />
            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleContinue}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Опубликовать</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Comments section */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>Комментарии ({comments.length})</Text>
          
          {/* New comment input */}
          <View style={styles.commentInputContainer}>
            <TextInput
              style={styles.commentInput}
              placeholder="Напишите комментарий..."
              placeholderTextColor={COLORS.textMuted}
              value={newComment}
              onChangeText={setNewComment}
              multiline
            />
            <TouchableOpacity
              style={styles.sendButton}
              onPress={handleComment}
              disabled={!newComment.trim()}
            >
              <Ionicons
                name="send"
                size={20}
                color={newComment.trim() ? COLORS.primary : COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>

          {/* Comments list */}
          {comments.map((comment) => (
            <View key={comment.id} style={styles.commentCard}>
              <View style={styles.commentAvatar}>
                {comment.avatar ? (
                  <Image
                    source={{ uri: comment.avatar }}
                    style={styles.commentAvatarImage}
                    contentFit="cover"
                  />
                ) : (
                  <Ionicons name="person" size={14} color={COLORS.textSecondary} />
                )}
              </View>
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentUsername}>{comment.username}</Text>
                  <Text style={styles.commentDate}>{formatDate(comment.created_at)}</Text>
                </View>
                <Text style={styles.commentText}>{comment.text}</Text>
              </View>
            </View>
          ))}

          {comments.length === 0 && (
            <Text style={styles.noComments}>Пока нет комментариев</Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: SIZES.lg,
    color: COLORS.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 100,
  },
  bookInfo: {
    marginBottom: SPACING.xl,
  },
  genreBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 20,
    marginBottom: SPACING.md,
  },
  genreText: {
    fontSize: SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  title: {
    fontSize: SIZES.xxxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  description: {
    fontSize: SIZES.base,
    color: COLORS.textSecondary,
    lineHeight: 24,
    marginBottom: SPACING.lg,
  },
  authorSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  authorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  authorInfo: {
    flex: 1,
  },
  authorLabel: {
    fontSize: SIZES.xs,
    color: COLORS.textMuted,
  },
  authorName: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  coAuthorsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
    gap: 4,
  },
  coAuthorsText: {
    fontSize: SIZES.xs,
    color: COLORS.primary,
    fontWeight: '600',
  },
  coAuthorsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: SPACING.md,
  },
  coAuthorsLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    marginRight: SPACING.xs,
  },
  coAuthorsNames: {
    fontSize: SIZES.sm,
    color: COLORS.primary,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  statText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  contentSection: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  contentTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  content: {
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    lineHeight: 26,
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success + '15',
    padding: SPACING.base,
    borderRadius: 16,
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  continueButtonText: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: COLORS.success,
  },
  continuationSection: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    padding: SPACING.base,
    marginBottom: SPACING.lg,
  },
  continuationInput: {
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    minHeight: 150,
    marginBottom: SPACING.md,
  },
  submitButton: {
    backgroundColor: COLORS.success,
    padding: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: '#fff',
  },
  commentsSection: {
    marginTop: SPACING.md,
  },
  commentsTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  commentInput: {
    flex: 1,
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentCard: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  commentAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentContent: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.md,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  commentUsername: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  commentDate: {
    fontSize: SIZES.xs,
    color: COLORS.textMuted,
  },
  commentText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  noComments: {
    fontSize: SIZES.md,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: SPACING.xl,
  },
});
