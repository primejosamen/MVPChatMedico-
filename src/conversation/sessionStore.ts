// src/conversation/sessionStore.ts
import { store } from '../data/store';
import { ConversationSession } from '../domain/types';

export const sessionStore = {
  getOrCreate(phone: string): ConversationSession {
    let session = store.sessions.get(phone);
    if (!session) {
      const now = new Date().toISOString();
      session = {
        id: store.newId('sess'),
        phone,
        state: 'START',
        lastMessage: '',
        createdAt: now,
        updatedAt: now,
      };
      store.sessions.set(phone, session);
    }
    return session;
  },

  get(phone: string): ConversationSession | undefined {
    return store.sessions.get(phone);
  },
};
