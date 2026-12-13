import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {CheckCircle2, Circle, Archive, Plus} from 'lucide-react-native';
import {
  SyncItem,
  createSyncItem,
  updateSyncItemStatus,
} from '../services/firebaseSync';
import {useResponsiveLayout} from '../utils/responsive';

interface WorkspaceScreenProps {
  uid: string;
  items: SyncItem[];
  loading: boolean;
}

export function WorkspaceScreen({uid, items, loading}: WorkspaceScreenProps) {
  const {gridColumns, horizontalPadding, maxContentWidth} = useResponsiveLayout();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredItems = items.filter(item => {
    if (filter === 'all') {
      return item.status !== 'archived';
    }
    return item.status === filter;
  });

  async function handleCreate() {
    if (!title.trim() || submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await createSyncItem(uid, title, details, priority);
      setTitle('');
      setDetails('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sync new item.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(item: SyncItem) {
    if (item.status === 'archived') {
      return;
    }
    const nextStatus = item.status === 'active' ? 'completed' : 'active';
    await updateSyncItemStatus(item.id, nextStatus);
  }

  async function handleArchive(item: SyncItem) {
    if (item.status === 'archived') {
      return;
    }
    await updateSyncItemStatus(item.id, 'archived');
  }

  return (
    <View style={[styles.screen, {paddingHorizontal: horizontalPadding}]}>
      <View style={[styles.innerContainer, {maxWidth: maxContentWidth}]}>
        {/* Composer Card */}
        <View style={styles.composerCard}>
          <Text style={styles.sectionTitle}>New Real-Time Item</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Item title (synced immediately to Firestore)"
            placeholderTextColor="#94A3B8"
            maxLength={120}
            style={styles.input}
          />
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Optional notes or release details"
            placeholderTextColor="#94A3B8"
            maxLength={500}
            style={[styles.input, styles.detailsInput]}
            multiline
          />
          <View style={styles.composerFooter}>
            <View style={styles.segmentedRow}>
              {(['low', 'medium', 'high'] as const).map(level => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.segmentBtn,
                    priority === level && styles.segmentBtnActive,
                  ]}
                  onPress={() => setPriority(level)}>
                  <Text
                    style={[
                      styles.segmentText,
                      priority === level && styles.segmentTextActive,
                    ]}>
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, (!title.trim() || submitting) && styles.primaryBtnDisabled]}
              disabled={!title.trim() || submitting}
              onPress={handleCreate}>
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Syncing...' : 'Add Item'}
              </Text>
            </TouchableOpacity>
          </View>
          {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        </View>

        {/* Filter Bar */}
        <View style={styles.filterHeader}>
          <Text style={styles.feedHeading}>Live Synced Feed ({filteredItems.length})</Text>
          <View style={styles.segmentedRow}>
            {(['all', 'active', 'completed'] as const).map(tab => (
              <TouchableOpacity
                key={tab}
                style={[styles.segmentBtn, filter === tab && styles.segmentBtnActive]}
                onPress={() => setFilter(tab)}>
                <Text style={[styles.segmentText, filter === tab && styles.segmentTextActive]}>
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#0F172A" />
            <Text style={styles.mutedCopy}>Connecting to Firestore stream...</Text>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No items in this view</Text>
            <Text style={styles.mutedCopy}>
              Add an item above to synchronize instantly across Android, iOS, and Web.
            </Text>
          </View>
        ) : (
          <FlatList
            key={`cols_${gridColumns}`}
            data={filteredItems}
            numColumns={gridColumns}
            keyExtractor={item => item.id}
            columnWrapperStyle={gridColumns > 1 ? styles.columnGap : undefined}
            contentContainerStyle={styles.listContent}
            renderItem={({item}) => (
              <View style={[styles.itemCard, gridColumns > 1 && styles.itemCardGrid]}>
                <View style={styles.itemHeader}>
                  <TouchableOpacity
                    style={styles.toggleRow}
                    onPress={() => handleToggle(item)}>
                    {item.status === 'completed' ? (
                      <CheckCircle2 size={20} color="#059669" />
                    ) : (
                      <Circle size={20} color="#64748B" />
                    )}
                    <Text
                      style={[
                        styles.itemTitle,
                        item.status === 'completed' && styles.itemTitleCompleted,
                      ]}
                      numberOfLines={2}>
                      {item.title}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.archiveBtn}
                    onPress={() => handleArchive(item)}>
                    <Archive size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>

                {item.details ? (
                  <Text style={styles.itemDetails} numberOfLines={3}>
                    {item.details}
                  </Text>
                ) : null}

                <Text style={styles.itemMeta}>
                  {item.priority.toUpperCase()} priority · {item.platformSource} · {item.status}
                </Text>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  innerContainer: {
    flex: 1,
    width: '100%',
    paddingTop: 16,
  },
  composerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  detailsInput: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  composerFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#0F172A',
    fontWeight: '600',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 10,
    gap: 6,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
  },
  filterHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 12,
    gap: 8,
  },
  feedHeading: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingBottom: 28,
    gap: 12,
  },
  columnGap: {
    gap: 12,
  },
  itemCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 8,
  },
  itemCardGrid: {
    minWidth: 0,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  toggleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  itemTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },
  archiveBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDetails: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  itemMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 12,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  mutedCopy: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});
