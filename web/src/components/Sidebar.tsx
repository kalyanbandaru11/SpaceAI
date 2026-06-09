import { useEffect, useState } from 'react';
import { MessageSquare, Plus, Trash2, Settings, LogOut, X, Sparkles } from 'lucide-react';
import { db, type Conversation } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeConversationId: string | null;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onOpenSettings: () => void;
}

export default function Sidebar({
  isOpen,
  onClose,
  activeConversationId,
  onNewChat,
  onSelectChat,
  onOpenSettings,
}: SidebarProps) {
  const { user, isGuest, signOut } = useAuth();
  const { isSupabaseReady } = useConfig();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isGuest || !user || !isSupabaseReady) {
      setConversations([]);
      return;
    }
    loadHistory();
  }, [user, isGuest, isSupabaseReady]);

  const loadHistory = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await db.loadConversations(user.id);
      setConversations(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('[SpaceAi] Delete clicked for conversation:', id);
    try {
      await db.deleteConversation(id);
      console.log('[SpaceAi] Delete succeeded for:', id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) onNewChat();
    } catch (err: any) {
      console.error('[SpaceAi] Delete failed:', err);
      alert('Failed to delete: ' + (err.message || 'Unknown error'));
    }
  };

  const handleNewChat = () => {
    onNewChat();
    onClose();
  };

  const handleSelect = (id: string) => {
    onSelectChat(id);
  };

  const handleSignOut = async () => {
    await signOut();
    onClose();
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden" onClick={onClose} />}

      <aside 
        className={`fixed md:relative inset-y-0 left-0 z-50 w-72 bg-black/95 backdrop-blur-2xl border-r border-white/5 transition-all duration-300 ease-in-out flex flex-col shadow-2xl overflow-hidden ${
          isOpen ? 'translate-x-0 md:ml-0' : '-translate-x-full md:-ml-[18rem]'
        }`}
      >
        <div className="stars-bg absolute inset-0 opacity-40 pointer-events-none" style={{ zIndex: -1 }} />
        {/* Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#3d81e3]/20 border border-[#3d81e3]/30 flex items-center justify-center">
              <Sparkles size={16} className="text-[#3d81e3]" />
            </div>
            <span className="font-bold tracking-tight text-white">SpaceAi</span>
          </div>
          <button 
            className="md:hidden p-2 rounded-lg hover:bg-white/5 text-white/50 hover:text-white transition-colors"
            onClick={onClose} 
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* New Chat */}
        <div className="p-4">
          <button 
            className="w-full flex items-center gap-3 px-4 py-3 bg-[#3d81e3] hover:bg-[#3d81e3]/90 text-white rounded-xl font-semibold transition-all shadow-[0_0_15px_rgba(61,129,227,0.2)] active:scale-95"
            onClick={handleNewChat}
          >
            <Plus size={18} />
            <span>New Mission Log</span>
          </button>
        </div>

        {/* History */}
        <div className="px-6 py-2 text-xs font-semibold text-white/30 uppercase tracking-wider">
          Recent Signals
        </div>
        
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
          {loading ? (
            <div className="flex gap-1.5 justify-center py-4">
              <span className="w-1.5 h-1.5 rounded-full bg-white/20 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-white/20 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-white/20 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-sm text-white/30 text-center py-4">
              {isGuest ? 'Guest mode — history not saved.' : 'No active logs.'}
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                role="button"
                tabIndex={0}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer group ${
                  activeConversationId === conv.id 
                    ? 'bg-white/10 text-white' 
                    : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
                onClick={() => handleSelect(conv.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSelect(conv.id); }}
              >
                <MessageSquare size={16} className={`flex-shrink-0 ${activeConversationId === conv.id ? 'text-[#3d81e3]' : 'text-white/40 group-hover:text-white/70'}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{conv.title}</div>
                  <div className="text-[10px] opacity-50 truncate mt-0.5">{conv.model_used}</div>
                </div>
                <button
                  className="flex-shrink-0 p-1.5 rounded-md text-white/30 hover:bg-red-500/20 hover:text-red-400 transition-all"
                  onClick={(e) => handleDelete(e, conv.id)}
                  aria-label="Delete conversation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/5 space-y-1">
          <button 
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-white/60 hover:bg-white/5 hover:text-white transition-colors text-sm font-medium"
            onClick={onOpenSettings}
          >
            <Settings size={18} />
            <span>Systems Check</span>
          </button>
          <button 
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-red-400/70 hover:bg-red-500/10 hover:text-red-400 transition-colors text-sm font-medium"
            onClick={handleSignOut}
          >
            <LogOut size={18} />
            <span>Abort Mission</span>
          </button>
        </div>
      </aside>
    </>
  );
}
