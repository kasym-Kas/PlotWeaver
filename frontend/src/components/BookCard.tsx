import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SPACING } from '../constants/theme';

interface Book {
  id: string;
  title: string;
  description: string;
  genre: string;
  author_name: string;
  co_authors: { id: string; username: string }[];
  allow_continuation: boolean;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
}

interface BookCardProps {
  book: Book;
  onPress: () => void;
  onLike: () => void;
}

const getGenreColor = (genre: string): string => {
  const colors: { [key: string]: string } = {
    'Fantasy': '#8B5CF6',
    'Sci-Fi': '#06B6D4',
    'Science Fiction': '#06B6D4',
    'Romance': '#EC4899',
    'Mystery': '#F59E0B',
    'Thriller': '#EF4444',
    'Horror': '#7C3AED',
    'Drama': '#10B981',
    'Adventure': '#F97316',
    'Comedy': '#FBBF24',
    'Poetry': '#A78BFA',
  };
  return colors[genre] || COLORS.primary;
};

export default function BookCard({ book, onPress, onLike }: BookCardProps) {
  const genreColor = getGenreColor(book.genre);
  const hasCoAuthors = book.co_authors && book.co_authors.length > 0;
  
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Genre badge */}
      <View style={[styles.genreBadge, { backgroundColor: genreColor + '20' }]}>
        <View style={[styles.genreDot, { backgroundColor: genreColor }]} />
        <Text style={[styles.genreText, { color: genreColor }]}>{book.genre}</Text>
      </View>
      
      {/* Title */}
      <Text style={styles.title} numberOfLines={2}>{book.title}</Text>
      
      {/* Description */}
      <Text style={styles.description} numberOfLines={3}>{book.description}</Text>
      
      {/* Author info */}
      <View style={styles.authorContainer}>
        <View style={styles.authorAvatar}>
          <Ionicons name="person" size={14} color={COLORS.textSecondary} />
        </View>
        <View style={styles.authorInfo}>
          <Text style={styles.authorName}>{book.author_name}</Text>
          {hasCoAuthors && (
            <Text style={styles.coAuthors}>
              +{book.co_authors.length} соавтор{book.co_authors.length > 1 ? 'ов' : ''}
            </Text>
          )}
        </View>
        {book.allow_continuation && (
          <View style={styles.continuationBadge}>
            <Ionicons name="git-branch-outline" size={12} color={COLORS.success} />
            <Text style={styles.continuationText}>Открыта</Text>
          </View>
        )}
      </View>
      
      {/* Stats */}
      <View style={styles.statsContainer}>
        <TouchableOpacity style={styles.statItem} onPress={onLike}>
          <Ionicons
            name={book.is_liked ? 'heart' : 'heart-outline'}
            size={20}
            color={book.is_liked ? COLORS.secondary : COLORS.textSecondary}
          />
          <Text style={[
            styles.statText,
            book.is_liked && { color: COLORS.secondary }
          ]}>{book.likes_count}</Text>
        </TouchableOpacity>
        
        <View style={styles.statItem}>
          <Ionicons name="chatbubble-outline" size={18} color={COLORS.textSecondary} />
          <Text style={styles.statText}>{book.comments_count}</Text>
        </View>
        
        <View style={styles.statItem}>
          <Ionicons name="bookmark-outline" size={18} color={COLORS.textSecondary} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    padding: SPACING.base,
    marginBottom: SPACING.base,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  genreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 20,
    gap: 6,
    marginBottom: SPACING.md,
  },
  genreDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  genreText: {
    fontSize: SIZES.xs,
    fontWeight: '600',
  },
  title: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  description: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.base,
  },
  authorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.base,
  },
  authorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  coAuthors: {
    fontSize: SIZES.xs,
    color: COLORS.primary,
    marginTop: 2,
  },
  continuationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
    gap: 4,
  },
  continuationText: {
    fontSize: SIZES.xs,
    color: COLORS.success,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
    gap: SPACING.lg,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
});
