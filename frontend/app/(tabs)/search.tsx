import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SIZES, SPACING, GENRES } from '../../src/constants/theme';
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

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);

  const handleSearch = useCallback(async () => {
    if (!query.trim() && !selectedGenre) return;
    
    setLoading(true);
    setSearched(true);
    try {
      const params: any = {};
      if (query.trim()) {
        params.search = query.trim();
      }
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
      console.error('Error searching:', error);
    } finally {
      setLoading(false);
    }
  }, [query, selectedGenre, token]);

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

  const handleGenreSelect = (genre: string | null) => {
    setSelectedGenre(genre);
    setTimeout(() => {
      if (genre || query.trim()) {
        handleSearch();
      }
    }, 100);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Поиск</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={COLORS.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Поиск книг..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
          <Ionicons name="search" size={20} color="#fff" />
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
            onPress={() => handleGenreSelect(null)}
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
              onPress={() => handleGenreSelect(genre.name)}
            >
              <Text style={[
                styles.genreChipText,
                selectedGenre === genre.name && styles.genreChipTextActive
              ]}>{genre.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : searched ? (
        <ScrollView
          style={styles.resultsList}
          contentContainerStyle={styles.resultsContent}
          showsVerticalScrollIndicator={false}
        >
          {books.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="search" size={64} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>Ничего не найдено</Text>
              <Text style={styles.emptySubtext}>Попробуйте другой запрос</Text>
            </View>
          ) : (
            <>
              <Text style={styles.resultsCount}>
                Найдено: {books.length}
              </Text>
              {books.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onPress={() => router.push(`/book/${book.id}`)}
                  onLike={() => handleLike(book.id, book.is_liked)}
                />
              ))}
            </>
          )}
        </ScrollView>
      ) : (
        <View style={styles.promptContainer}>
          <Ionicons name="search" size={64} color={COLORS.textMuted} />
          <Text style={styles.promptText}>Найдите истории</Text>
          <Text style={styles.promptSubtext}>Введите название или выберите жанр</Text>
        </View>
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
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.base,
  },
  title: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.sm,
    marginBottom: SPACING.base,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    paddingHorizontal: SPACING.base,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    paddingVertical: SPACING.md,
  },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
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
  resultsList: {
    flex: 1,
  },
  resultsContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 100,
  },
  resultsCount: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.base,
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
  promptContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  promptText: {
    fontSize: SIZES.xl,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginTop: SPACING.base,
  },
  promptSubtext: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
});
