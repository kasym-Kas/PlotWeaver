import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SIZES, SPACING } from '../../src/constants/theme';
import BookCard from '../../src/components/BookCard';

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

export default function LibraryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMyBooks = useCallback(async () => {
    if (!user || !token) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await axios.get(`${API_URL}/api/books`, {
        params: { author_id: user.id },
        headers: { Authorization: `Bearer ${token}` }
      });
      setBooks(response.data.books || []);
    } catch (error) {
      console.error('Error fetching books:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, token]);

  useEffect(() => {
    fetchMyBooks();
  }, [fetchMyBooks]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMyBooks();
  };

  const handleLike = async (bookId: string, isLiked: boolean) => {
    if (!token) return;
    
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

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.authPrompt}>
          <Ionicons name="library" size={64} color={COLORS.textMuted} />
          <Text style={styles.authTitle}>Ваша библиотека</Text>
          <Text style={styles.authSubtitle}>Войдите, чтобы увидеть свои книги</Text>
          <TouchableOpacity
            style={styles.authButton}
            onPress={() => router.push('/(auth)/login')}
          >
            <Text style={styles.authButtonText}>Войти</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Моя библиотека</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/(tabs)/write')}
        >
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{books.length}</Text>
          <Text style={styles.statLabel}>Книг</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {books.filter(b => b.author_id === user.id).length}
          </Text>
          <Text style={styles.statLabel}>Автор</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {books.filter(b => b.co_authors?.some(ca => ca.id === user.id)).length}
          </Text>
          <Text style={styles.statLabel}>Соавтор</Text>
        </View>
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
              <Text style={styles.emptyText}>У вас пока нет книг</Text>
              <Text style={styles.emptySubtext}>Напишите свою первую историю!</Text>
              <TouchableOpacity
                style={styles.writeButton}
                onPress={() => router.push('/(tabs)/write')}
              >
                <Text style={styles.writeButtonText}>Начать писать</Text>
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
  title: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
    marginBottom: SPACING.base,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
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
    paddingTop: 60,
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
  authPrompt: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  authTitle: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
  },
  authSubtitle: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  authButton: {
    marginTop: SPACING.xl,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xxl,
    paddingVertical: SPACING.md,
    borderRadius: 12,
  },
  authButtonText: {
    fontSize: SIZES.base,
    color: '#fff',
    fontWeight: '600',
  },
});
