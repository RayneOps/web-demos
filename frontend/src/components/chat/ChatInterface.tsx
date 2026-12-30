import { useState, useEffect, useRef } from 'react';
import { useConversationStore } from '../../store/conversationStore';
import { conversationApi } from '../../services/api';
import { Message, AssistantResponse } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card, CardContent } from '../ui/Card';
import { Send, Loader2, AlertCircle, CheckCircle, MessageSquare, Bot, User } from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

interface ChatInterfaceProps {
  hotelId?: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  language?: string;
  onEnquiryCreated?: () => void;
  onServiceRequestCreated?: () => void;
}

export function ChatInterface({
  hotelId,
  guestName,
  guestEmail,
  guestPhone,
  language = 'en',
  onEnquiryCreated,
  onServiceRequestCreated,
}: ChatInterfaceProps) {
  const {
    currentConversation,
    messages,
    addMessage,
    setCurrentConversation,
    isLoading,
    setLoading,
    error,
    setError,
  } = useConversationStore();

  const [input, setInput] = useState('');
  const [showClarification, setShowClarification] = useState(false);
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationIdRef = useRef<string | null>(null);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const content = input;
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const response = await conversationApi.sendMessage({
        content,
        guestName,
        guestEmail,
        guestPhone,
        language,
        hotelId,
      });

      conversationIdRef.current = response.conversation.id;

      if (!currentConversation || currentConversation.id !== response.conversation.id) {
        setCurrentConversation(response.conversation);
      }

      addMessage(response.message);

      if (response.message.metadata?.action === 'create_enquiry' || response.message.suggestedActions?.includes('create_enquiry')) {
        setShowClarification(true);
      }

      if (response.message.metadata?.action === 'create_service_request') {
        onServiceRequestCreated?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClarificationSubmit = async () => {
    if (!conversationIdRef.current) return;

    setLoading(true);
    try {
      const response = await conversationApi.sendMessage({
        content: JSON.stringify(clarificationAnswers),
        hotelId,
      });

      addMessage(response.message);

      if (response.message.metadata?.action === 'check_availability') {
        onEnquiryCreated?.();
      }

      setShowClarification(false);
      setClarificationAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit details');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
            <Bot className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900">{currentConversation ? 'Conversation Active' : 'Start a Conversation'}</p>
            <p className="text-xs text-gray-500">
              {currentConversation?.guestName ? `Guest: ${currentConversation.guestName}` : 'New guest'}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {currentConversation?.status === 'WAITING_STAFF' && (
              <span className="px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
                Waiting for Staff
              </span>
            )}
            {currentConversation?.status === 'RESOLVED' && (
              <span className="px-2 py-1 text-xs bg-green-100 text-green-800 rounded-full">
                Resolved
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <MessageSquare className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p className="text-sm">Start a conversation by sending a message below</p>
            <p className="text-xs text-gray-400 mt-1">Ask about check-in times, room availability, amenities, or request services</p>
          </div>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {showClarification && currentConversation && (
          <ClarificationForm
            message={messages[messages.length - 1]}
            onSubmit={handleClarificationSubmit}
            onCancel={() => setShowClarification(false)}
            answers={clarificationAnswers}
            setAnswers={setClarificationAnswers}
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200">
          <div className="flex items-center gap-2 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 rounded-b-xl">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            disabled={isLoading || showClarification}
            aria-label="Chat message input"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading || showClarification}
            loading={isLoading}
            aria-label="Send message"
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
        <p className="text-xs text-gray-500 text-center mt-2">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </Card>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isGuest = message.role === 'GUEST';
  const isAssistant = message.role === 'ASSISTANT';

  return (
    <div
      className={clsx(
        'flex gap-2 max-w-[85%]',
        isGuest ? 'flex-row-reverse justify-end' : 'justify-start'
      )}
    >
      {!isGuest && (
        <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-1">
          <Bot className="w-3.5 h-3.5 text-blue-600" />
        </div>
      )}
      {isGuest && (
        <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-1 order-2">
          <User className="w-3.5 h-3.5 text-gray-600" />
        </div>
      )}

      <div
        className={clsx(
          'rounded-2xl px-4 py-2',
          isGuest
            ? 'bg-blue-600 text-white rounded-tr-sm'
            : 'bg-gray-100 text-gray-900 rounded-tl-sm'
        )}
      >
        <div className="prose prose-sm max-w-none text-inherit">{message.content}</div>

        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 pt-2 border-t border-current/20">
            <p className="text-xs opacity-70">Sources: {message.sources.join(', ')}</p>
          </div>
        )}

        <div className="mt-1 flex items-center gap-1 text-xs opacity-60">
          <span>{format(new Date(message.createdAt), 'HH:mm')}</span>
          {message.metadata?.demoMode && (
            <span className="px-1.5 py-0.5 bg-yellow-200 text-yellow-800 rounded text-[10px]">
              DEMO
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function ClarificationForm({
  message,
  onSubmit,
  onCancel,
  answers,
  setAnswers,
}: {
  message: Message;
  onSubmit: () => void;
  onCancel: () => void;
  answers: Record<string, string>;
  setAnswers: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}) {
  const questions = message.clarificationQuestions || [];
  const metadata = message.metadata || {};

  if (questions.length === 0 && !metadata.action) return null;

  return (
    <Card variant="outlined" className="border-blue-200 bg-blue-50">
      <CardContent className="pt-4">
        <div className="flex items-start gap-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
            <Bot className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900">I need a few more details</p>
            <p className="text-sm text-gray-600">Please provide the following information:</p>
          </div>
        </div>

        {questions.map((question, index) => (
          <Input
            key={index}
            label={question}
            value={answers[question] || ''}
            onChange={(e) => setAnswers({ ...answers, [question]: e.target.value })}
            placeholder={`Enter ${question.toLowerCase()}`}
          />
        ))}

        {metadata.action === 'check_availability' && (
          <>
            <Input
              label="Check-in Date"
              type="date"
              value={answers['Check-in Date'] || ''}
              onChange={(e) => setAnswers({ ...answers, 'Check-in Date': e.target.value })}
              min={new Date().toISOString().split('T')[0]}
            />
            <Input
              label="Check-out Date"
              type="date"
              value={answers['Check-out Date'] || ''}
              onChange={(e) => setAnswers({ ...answers, 'Check-out Date': e.target.value })}
              min={new Date().toISOString().split('T')[0]}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Adults"
                type="number"
                value={answers['Adults'] || '1'}
                onChange={(e) => setAnswers({ ...answers, Adults: e.target.value })}
                min="1"
                max="10"
              />
              <Input
                label="Children"
                type="number"
                value={answers['Children'] || '0'}
                onChange={(e) => setAnswers({ ...answers, Children: e.target.value })}
                min="0"
                max="10"
              />
            </div>
          </>
        )}

        <div className="flex gap-2 mt-4">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onSubmit} loading={answers.loading}>
            Submit Details
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}