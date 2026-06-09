import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  FlatList, KeyboardAvoidingView, Platform, ActivityIndicator, SafeAreaView, Keyboard
} from 'react-native';
import Markdown from 'react-native-markdown-display';
import { Send, Menu, Bot } from 'lucide-react-native';
import { aiService, ModelType, Message } from '../services/aiService';
import { dbService, ChatMessage, Conversation } from '../services/dbService';
import { SETUP_HINT } from '../services/config';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { useNavigation, DrawerActions } from '@react-navigation/native';

function createLocalMessage(
  role: ChatMessage['role'],
  content: string,
  conversationId: string,
  userId: string
): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    conversation_id: conversationId,
    user_id: userId,
    role,
    content,
    created_at: new Date().toISOString(),
  };
}

export default function ChatScreen({ route }: any) {
  const { user, isGuest } = useAuth();
  const { isAiReady, isGeminiReady, isGroqReady } = useConfig();
  const navigation = useNavigation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [model, setModel] = useState<ModelType>('gemini-2.5-flash');
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const currentModelReady =
    model === 'gemini-2.5-flash' ? isGeminiReady : isGroqReady;

  // Load conversation if passed via route params
  useEffect(() => {
    if (route.params?.conversationId) {
      loadConversation(route.params.conversationId);
    } else {
      // Clear current state for a new chat
      setConversation(null);
      setMessages([]);
    }
  }, [route.params?.conversationId]);

  const loadConversation = async (id: string) => {
    if (isGuest) return;

    try {
      const msgs = await dbService.loadMessages(id);
      setMessages(msgs);
      setConversation({
        id,
        user_id: user?.id || '',
        title: 'Chat',
        model_used: model,
        created_at: '',
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() || !user) return;

    const userText = inputText.trim();
    setInputText('');
    Keyboard.dismiss();

    let currentConversation = conversation;
    let userMsg: ChatMessage;

    if (isGuest) {
      if (!currentConversation) {
        currentConversation = {
          id: `local-${Date.now()}`,
          user_id: user.id,
          title: userText.substring(0, 30) + '...',
          model_used: model,
          created_at: new Date().toISOString(),
        };
        setConversation(currentConversation);
      }
      userMsg = createLocalMessage('user', userText, currentConversation.id, user.id);
      setMessages((prev) => [...prev, userMsg]);
    } else {
      if (!currentConversation) {
        try {
          currentConversation = await dbService.startNewConversation(
            user.id,
            model,
            userText.substring(0, 30) + '...'
          );
          setConversation(currentConversation);
        } catch (e) {
          console.error('Failed to create conversation', e);
          return;
        }
      }

      try {
        userMsg = await dbService.saveMessage(
          currentConversation.id,
          user.id,
          'user',
          userText
        );
        setMessages((prev) => [...prev, userMsg]);
      } catch (e) {
        console.error('Failed to save message', e);
        return;
      }
    }

    try {
      setIsLoading(true);

      const history: Message[] = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const responseText = await aiService.sendMessage(model, history);

      if (isGuest) {
        const aiMsg = createLocalMessage(
          'assistant',
          responseText,
          currentConversation.id,
          user.id
        );
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        const aiMsg = await dbService.saveMessage(
          currentConversation.id,
          user.id,
          'assistant',
          responseText
        );
        setMessages((prev) => [...prev, aiMsg]);
      }
    } catch (error: any) {
      console.error(error);
      const errorMsg = createLocalMessage(
        'assistant',
        error.message || 'Error communicating with AI. Check API keys in Settings.',
        currentConversation!.id,
        user.id
      );
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleModel = () => {
    setModel((prev) => (prev === 'gemini-2.5-flash' ? 'llama-3' : 'gemini-2.5-flash'));
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.messageWrapper, isUser ? styles.messageWrapperUser : styles.messageWrapperAssistant]}>
        {!isUser && (
          <View style={styles.botIconContainer}>
            <Bot size={20} color="#fff" />
          </View>
        )}
        <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
          {isUser ? (
            <Text style={styles.userText}>{item.content}</Text>
          ) : (
            <Markdown style={markdownStyles}>{item.content}</Markdown>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.openDrawer())} style={styles.iconButton}>
          <Menu size={24} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>SpaceAi</Text>
          <TouchableOpacity style={styles.modelSelector} onPress={toggleModel}>
            <Text style={styles.modelText}>{model === 'gemini-2.5-flash' ? 'Gemini 2.5 Flash' : 'Llama 3'}</Text>
          </TouchableOpacity>
        </View>
        
        <View style={styles.placeholder} />
      </View>

      {!isAiReady && (
        <View style={styles.setupBanner}>
          <Text style={styles.setupBannerTitle}>AI keys not set up</Text>
          <Text style={styles.setupBannerText}>{SETUP_HINT}</Text>
          <Text style={styles.setupBannerHint}>
            Get a free Gemini key at aistudio.google.com/apikey
          </Text>
          <TouchableOpacity
            style={styles.setupButton}
            onPress={() => navigation.navigate('Settings' as never)}
          >
            <Text style={styles.setupButtonText}>Open Settings →</Text>
          </TouchableOpacity>
        </View>
      )}

      {!currentModelReady && isAiReady && (
        <View style={styles.setupBanner}>
          <Text style={styles.setupBannerText}>
            {model === 'gemini-2.5-flash'
              ? 'Gemini key missing — tap the model badge above to switch to Llama 3.'
              : 'Groq key missing — tap the model badge above to switch to Gemini.'}
          </Text>
        </View>
      )}

      {/* Chat Area */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.chatContainer}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {/* Input Area */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.inputWrapper}>
          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.loadingText}>SpaceAi is thinking...</Text>
            </View>
          )}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Message SpaceAi..."
              placeholderTextColor="#64748b"
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={2000}
            />
            <TouchableOpacity 
              style={[styles.sendButton, (!inputText.trim() || !currentModelReady) && styles.sendButtonDisabled]} 
              onPress={handleSend}
              disabled={!inputText.trim() || isLoading || !currentModelReady}
            >
              <Send size={20} color={inputText.trim() && !isLoading ? "#fff" : "#475569"} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  setupBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  setupBannerTitle: {
    color: '#fbbf24',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  setupBannerText: {
    color: '#fde68a',
    fontSize: 13,
    lineHeight: 18,
  },
  setupBannerHint: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  setupButton: {
    marginTop: 12,
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  setupButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modelSelector: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 4,
  },
  modelText: {
    color: '#60a5fa',
    fontSize: 12,
    fontWeight: '600',
  },
  iconButton: {
    padding: 8,
  },
  placeholder: {
    width: 40,
  },
  chatContainer: {
    padding: 16,
    paddingBottom: 20,
  },
  messageWrapper: {
    flexDirection: 'row',
    marginBottom: 16,
    maxWidth: '100%',
  },
  messageWrapperUser: {
    justifyContent: 'flex-end',
  },
  messageWrapperAssistant: {
    justifyContent: 'flex-start',
  },
  botIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 4,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 14,
    borderRadius: 20,
  },
  userBubble: {
    backgroundColor: '#3b82f6',
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: '#1e293b',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  userText: {
    color: '#fff',
    fontSize: 16,
    lineHeight: 24,
  },
  inputWrapper: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    backgroundColor: '#0f172a',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginLeft: 8,
  },
  loadingText: {
    color: '#94a3b8',
    marginLeft: 8,
    fontSize: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#1e293b',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 50,
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    maxHeight: 120,
    paddingTop: Platform.OS === 'ios' ? 12 : 8,
    paddingBottom: Platform.OS === 'ios' ? 12 : 8,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
    marginBottom: 4,
  },
  sendButtonDisabled: {
    backgroundColor: 'transparent',
  },
});

const markdownStyles = StyleSheet.create({
  body: { color: '#f8fafc', fontSize: 16, lineHeight: 24 },
  code_inline: { backgroundColor: '#0f172a', color: '#38bdf8', borderRadius: 4, padding: 4 },
  code_block: { backgroundColor: '#0f172a', color: '#e2e8f0', borderRadius: 8, padding: 12, marginTop: 8, marginBottom: 8 },
  fence: { backgroundColor: '#0f172a', color: '#e2e8f0', borderRadius: 8, padding: 12, marginTop: 8, marginBottom: 8 },
  link: { color: '#60a5fa' },
  heading1: { color: '#fff', marginTop: 16, marginBottom: 8 },
  heading2: { color: '#fff', marginTop: 16, marginBottom: 8 },
  heading3: { color: '#fff', marginTop: 16, marginBottom: 8 },
});
