import { useState, useEffect } from 'react';
import { ChatInterface } from '../components/chat/ChatInterface';
import { useConversationStore } from '../store/conversationStore';
import { Card, CardContent } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Hotel, Loader2, X } from 'lucide-react';
import { clsx } from 'clsx';

export function GuestChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [hotelId, setHotelId] = useState('');
  const [guestInfo, setGuestInfo] = useState({ name: '', email: '', phone: '' });
  const [showInfoForm, setShowInfoForm] = useState(false);
  const { clear } = useConversationStore();

  const handleStartChat = () => {
    if (!hotelId) return;
    if (!guestInfo.name || !guestInfo.email) {
      setShowInfoForm(true);
      return;
    }
    setIsOpen(true);
    clear();
  };

  const handleCloseChat = () => {
    setIsOpen(false);
    setShowInfoForm(false);
    clear();
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          size="lg"
          className="w-14 h-14 rounded-full shadow-lg"
          onClick={() => {
            if (hotelId && guestInfo.name && guestInfo.email) {
              setIsOpen(true);
            } else {
              setShowInfoForm(true);
            }
          }}
          aria-label="Open chat"
        >
          <Hotel className="w-7 h-7" />
        </Button>

        {showInfoForm && (
          <Card className="absolute bottom-16 right-0 w-96 shadow-xl animate-slide-up" role="dialog" aria-modal="true" aria-labelledby="chat-form-title">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 id="chat-form-title" className="text-lg font-semibold">Start a Conversation</h2>
                <Button variant="ghost" size="sm" onClick={() => setShowInfoForm(false)}>
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <Input
                label="Hotel ID"
                value={hotelId}
                onChange={(e) => setHotelId(e.target.value)}
                placeholder="Enter hotel ID"
                required
              />

              <Input
                label="Your Name"
                value={guestInfo.name}
                onChange={(e) => setGuestInfo({ ...guestInfo, name: e.target.value })}
                placeholder="John Doe"
                required
              />

              <Input
                label="Email"
                type="email"
                value={guestInfo.email}
                onChange={(e) => setGuestInfo({ ...guestInfo, email: e.target.value })}
                placeholder="john@example.com"
                required
              />

              <Input
                label="Phone (optional)"
                value={guestInfo.phone}
                onChange={(e) => setGuestInfo({ ...guestInfo, phone: e.target.value })}
                placeholder="+1 (555) 123-4567"
              />

              <Button className="w-full mt-4" onClick={handleStartChat}>
                Start Chat
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={handleCloseChat} aria-hidden="true" />
      <Card className="relative w-full max-w-md h-[70vh] md:h-[85vh] shadow-xl animate-slide-up flex flex-col" role="dialog" aria-modal="true">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Hotel className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900">Hotel Assistant</p>
              <p className="text-xs text-gray-500">We're here to help</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleCloseChat} aria-label="Close chat">
            <X className="w-5 h-5" />
          </Button>
        </div>

        <ChatInterface
          hotelId={hotelId}
          guestName={guestInfo.name}
          guestEmail={guestInfo.email}
          guestPhone={guestInfo.phone}
          onEnquiryCreated={() => {}}
          onServiceRequestCreated={() => {}}
        />
      </Card>
    </div>
  );
}