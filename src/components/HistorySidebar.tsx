import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Alert } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { MessageSquare, Plus, Trash2 } from 'lucide-react-native';
import { dbService, Conversation } from '../services/dbService';
import { useAuth } from '../context/AuthContext';

export default function HistorySidebar(props: any) {
  const { user, isGuest } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(!isGuest);

  useEffect(() => {
    if (isGuest) {
      setConversations([]);
      setLoading(false);
      return;
    }

    if (user) {
      loadHistory();
    }
  }, [user, isGuest]);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const data = await dbService.loadConversations(user!.id);
      setConversations(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    props.navigation.navigate('Chat', { conversationId: null });
  };

  const loadConversation = (id: string) => {
    props.navigation.navigate('Chat', { conversationId: id });
  };

  const deleteConversation = (id: string) => {
    Alert.alert(
      'Delete Chat',
      'Are you sure you want to delete this conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await dbService.deleteConversation(id);
              setConversations(prev => prev.filter(c => c.id !== id));
              props.navigation.navigate('Chat', { conversationId: null });
            } catch (e) {
              console.error(e);
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }: { item: Conversation }) => (
    <TouchableOpacity 
      style={styles.chatItem} 
      onPress={() => loadConversation(item.id)}
    >
      <View style={styles.chatItemLeft}>
        <MessageSquare size={20} color="#94a3b8" />
        <View style={styles.chatItemTextContainer}>
          <Text style={styles.chatTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.chatModel}>{item.model_used}</Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => deleteConversation(item.id)} style={styles.deleteButton}>
        <Trash2 size={18} color="#ef4444" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <DrawerContentScrollView {...props} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}>SpaceAi</Text>
        
        <TouchableOpacity style={styles.newChatBtn} onPress={startNewChat}>
          <Plus size={20} color="#fff" />
          <Text style={styles.newChatText}>New Chat</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Recent</Text>

        {loading ? (
          <ActivityIndicator color="#3b82f6" style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={conversations}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            scrollEnabled={false}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                {isGuest
                  ? 'Guest mode: chat history is not saved.'
                  : 'No conversations yet.'}
              </Text>
            }
          />
        )}
      </DrawerContentScrollView>
      
      <View style={styles.footer}>
        <TouchableOpacity 
          style={styles.settingsBtn}
          onPress={() => props.navigation.navigate('Settings')}
        >
          <Text style={styles.settingsText}>Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollContent: {
    padding: 16,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    marginTop: 10,
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    padding: 14,
    borderRadius: 12,
    marginBottom: 24,
  },
  newChatText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  sectionTitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 12,
    letterSpacing: 1,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  chatItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  chatItemTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  chatTitle: {
    color: '#e2e8f0',
    fontSize: 15,
    marginBottom: 4,
  },
  chatModel: {
    color: '#64748b',
    fontSize: 11,
  },
  deleteButton: {
    padding: 8,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 10,
    fontStyle: 'italic',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  settingsBtn: {
    paddingVertical: 12,
  },
  settingsText: {
    color: '#94a3b8',
    fontSize: 16,
  },
});
