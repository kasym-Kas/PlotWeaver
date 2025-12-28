import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SIZES, SPACING, GENRES } from '../../src/constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function WriteScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [genre, setGenre] = useState('');
  const [allowContinuation, setAllowContinuation] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showGenrePicker, setShowGenrePicker] = useState(false);

  const handlePublish = async () => {
    if (!user || !token) {
      Alert.alert('Ошибка', 'Войдите, чтобы публиковать');
      router.push('/(auth)/login');
      return;
    }

    if (!title.trim()) {
      Alert.alert('Ошибка', 'Введите название книги');
      return;
    }

    if (!genre) {
      Alert.alert('Ошибка', 'Выберите жанр');
      return;
    }

    if (!content.trim()) {
      Alert.alert('Ошибка', 'Напишите текст книги');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API_URL}/api/books`,
        {
          title: title.trim(),
          description: description.trim() || 'Нет описания',
          genre,
          content: content.trim(),
          allow_continuation: allowContinuation,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      Alert.alert('Успех!', 'Книга опубликована', [
        {
          text: 'Открыть',
          onPress: () => router.push(`/book/${response.data.id}`),
        },
        { text: 'OK', onPress: () => {
          setTitle('');
          setDescription('');
          setContent('');
          setGenre('');
        }},
      ]);
    } catch (error: any) {
      console.error('Error publishing:', error);
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось опубликовать');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.authPrompt}>
          <Ionicons name="create" size={64} color={COLORS.textMuted} />
          <Text style={styles.authTitle}>Напишите книгу</Text>
          <Text style={styles.authSubtitle}>Войдите, чтобы начать писать</Text>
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
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Новая книга</Text>
        <TouchableOpacity
          style={styles.publishButton}
          onPress={handlePublish}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.publishButtonText}>Опубликовать</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Title */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Название</Text>
          <TextInput
            style={styles.titleInput}
            placeholder="Название вашей книги"
            placeholderTextColor={COLORS.textMuted}
            value={title}
            onChangeText={setTitle}
            maxLength={100}
          />
        </View>

        {/* Genre */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Жанр</Text>
          <TouchableOpacity
            style={styles.genreSelector}
            onPress={() => setShowGenrePicker(!showGenrePicker)}
          >
            <Text style={genre ? styles.genreText : styles.genrePlaceholder}>
              {genre || 'Выберите жанр'}
            </Text>
            <Ionicons
              name={showGenrePicker ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>
          {showGenrePicker && (
            <View style={styles.genreList}>
              {GENRES.map((g) => (
                <TouchableOpacity
                  key={g.id}
                  style={[
                    styles.genreOption,
                    genre === g.name && styles.genreOptionActive,
                  ]}
                  onPress={() => {
                    setGenre(g.name);
                    setShowGenrePicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.genreOptionText,
                      genre === g.name && styles.genreOptionTextActive,
                    ]}
                  >
                    {g.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Description */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Описание</Text>
          <TextInput
            style={styles.descriptionInput}
            placeholder="Краткое описание книги"
            placeholderTextColor={COLORS.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={500}
          />
        </View>

        {/* Content */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Текст книги</Text>
          <TextInput
            style={styles.contentInput}
            placeholder="Начните писать вашу историю..."
            placeholderTextColor={COLORS.textMuted}
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Allow continuation */}
        <TouchableOpacity
          style={styles.continuationToggle}
          onPress={() => setAllowContinuation(!allowContinuation)}
        >
          <View style={styles.continuationInfo}>
            <Ionicons
              name="git-branch-outline"
              size={24}
              color={allowContinuation ? COLORS.success : COLORS.textMuted}
            />
            <View style={styles.continuationText}>
              <Text style={styles.continuationTitle}>
                Разрешить продолжение
              </Text>
              <Text style={styles.continuationDesc}>
                Другие писатели смогут продолжить вашу историю
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.toggle,
              allowContinuation && styles.toggleActive,
            ]}
          >
            <View
              style={[
                styles.toggleKnob,
                allowContinuation && styles.toggleKnobActive,
              ]}
            />
          </View>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
  headerTitle: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  publishButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.sm,
    borderRadius: 12,
  },
  publishButtonText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 120,
  },
  inputGroup: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  titleInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  genreSelector: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  genreText: {
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
  },
  genrePlaceholder: {
    fontSize: SIZES.base,
    color: COLORS.textMuted,
  },
  genreList: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  genreOption: {
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  genreOptionActive: {
    backgroundColor: COLORS.primary + '20',
  },
  genreOptionText: {
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
  },
  genreOptionTextActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  descriptionInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    minHeight: 80,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contentInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    fontSize: SIZES.base,
    color: COLORS.textPrimary,
    minHeight: 200,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  continuationToggle: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: SPACING.base,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  continuationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.md,
  },
  continuationText: {
    flex: 1,
  },
  continuationTitle: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  continuationDesc: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.border,
    padding: 2,
  },
  toggleActive: {
    backgroundColor: COLORS.success,
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  toggleKnobActive: {
    marginLeft: 22,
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
