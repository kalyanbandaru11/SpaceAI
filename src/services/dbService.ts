import { getSupabase } from './supabaseClient';
import { ModelType, Role } from './aiService';

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model_used: ModelType;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: Role;
  content: string;
  created_at: string;
}

export const dbService = {
  async startNewConversation(userId: string, modelUsed: ModelType, title: string = 'New Conversation'): Promise<Conversation> {
    const { data, error } = await getSupabase()
      .from('conversations')
      .insert([{ user_id: userId, title, model_used: modelUsed }])
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async loadConversations(userId: string): Promise<Conversation[]> {
    const { data, error } = await getSupabase()
      .from('conversations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async loadMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data, error } = await getSupabase()
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async saveMessage(conversationId: string, userId: string, role: Role, content: string): Promise<ChatMessage> {
    const { data, error } = await getSupabase()
      .from('messages')
      .insert([{
        conversation_id: conversationId,
        user_id: userId,
        role,
        content
      }])
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async deleteConversation(conversationId: string): Promise<void> {
    const { error } = await getSupabase()
      .from('conversations')
      .delete()
      .eq('id', conversationId);

    if (error) throw new Error(error.message);
  }
};
