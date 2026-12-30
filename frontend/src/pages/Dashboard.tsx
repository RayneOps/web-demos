import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { hotelApi, conversationApi, reportingApi } from '../services/api';
import { Hotel, Conversation, Enquiry, ServiceRequest } from '../types';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { Loader2, Users, MessageSquare, Calendar, AlertTriangle, TrendingUp, Building2, Bell } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { clsx } from 'clsx';

export function Dashboard() {
  const { user } = useAuthStore();
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [stats, setStats] = useState({
    activeConversations: 0,
    pendingEnquiries: 0,
    urgentRequests: 0,
    totalToday: 0,
  });
  const [reports, setReports] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'conversations' | 'enquiries' | 'requests' | 'reports'>('overview');
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start: subDays(new Date(), 30), end: new Date() });

  useEffect(() => {
    loadData();
  }, [user?.hotelId, activeTab, dateRange]);

  const loadData = async () => {
    if (!user?.hotelId) return;
    setLoading(true);
    try {
      const [hotelData, convData, enqData, reqData] = await Promise.all([
        hotelApi.get(),
        conversationApi.listConversations({ limit: 20 }),
        conversationApi.getEnquiries({ limit: 20 }),
        conversationApi.getServiceRequests({ limit: 20 }),
      ]);
      setHotel(hotelData);
      setConversations(convData.conversations || []);
      setEnquiries(enqData.enquiries || []);
      setServiceRequests(reqData.requests || []);

      const activeConv = convData.conversations?.filter((c: Conversation) => c.status === 'ACTIVE' || c.status === 'WAITING_STAFF').length || 0;
      const pendingEnq = enqData.enquiries?.filter((e: Enquiry) => e.status === 'PENDING' || e.status === 'ENQUIRY_SENT').length || 0;
      const urgentReq = reqData.requests?.filter((r: ServiceRequest) => r.priority === 'URGENT' && r.status !== 'RESOLVED').length || 0;

      setStats({
        activeConversations: activeConv,
        pendingEnquiries: pendingEnq,
        urgentRequests: urgentReq,
        totalToday: activeConv + pendingEnq + urgentReq,
      });

      if (activeTab === 'reports') {
        const reportData = await reportingApi.getFullReport({
          periodStart: dateRange.start.toISOString(),
          periodEnd: dateRange.end.toISOString(),
        });
        setReports(reportData);
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{hotel?.name || 'Dashboard'}</h1>
          <p className="text-gray-500">Welcome back, {user?.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-800 rounded-full text-sm">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Online
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Conversations"
          value={stats.activeConversations}
          icon={MessageSquare}
          color="blue"
        />
        <StatCard
          title="Pending Enquiries"
          value={stats.pendingEnquiries}
          icon={Calendar}
          color="yellow"
        />
        <StatCard
          title="Urgent Requests"
          value={stats.urgentRequests}
          icon={AlertTriangle}
          color="red"
        />
        <StatCard
          title="Total Items"
          value={stats.totalToday}
          icon={TrendingUp}
          color="purple"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries</TabsTrigger>
          <TabsTrigger value="requests">Service Requests</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Recent Conversations</h3>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('conversations')}>View All</Button>
              </CardHeader>
              <CardContent>
                <ConversationList conversations={conversations.slice(0, 5)} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Recent Enquiries</h3>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('enquiries')}>View All</Button>
              </CardHeader>
              <CardContent>
                <EnquiryList enquiries={enquiries.slice(0, 5)} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Urgent Service Requests</h3>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('requests')}>View All</Button>
            </CardHeader>
            <CardContent>
              <ServiceRequestList requests={serviceRequests.filter(r => r.priority === 'URGENT' || r.priority === 'HIGH').slice(0, 5)} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conversations">
          <ConversationTable conversations={conversations} onRefresh={loadData} />
        </TabsContent>

        <TabsContent value="enquiries">
          <EnquiryTable enquiries={enquiries} onRefresh={loadData} />
        </TabsContent>

        <TabsContent value="requests">
          <ServiceRequestTable requests={serviceRequests} onRefresh={loadData} />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsView reports={reports} dateRange={dateRange} onDateChange={setDateRange} onRefresh={loadData} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    yellow: 'bg-yellow-50 text-yellow-600 border-yellow-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
  };

  return (
    <Card className={clsx('border-l-4', colors[color as keyof typeof colors])}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          </div>
          <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colors[color as keyof typeof colors])}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ConversationList({ conversations }: { conversations: Conversation[] }) {
  if (conversations.length === 0) {
    return <p className="text-gray-500 text-sm text-center py-4">No conversations yet</p>;
  }

  return (
    <div className="space-y-3">
      {conversations.map((conv) => (
        <div key={conv.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <MessageSquare className="w-4 h-4 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 truncate">{conv.guestName || 'Anonymous Guest'}</p>
              <p className="text-xs text-gray-500 truncate">{conv.guestEmail || 'No email'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={conv.status} />
            <span className="text-xs text-gray-500">{format(new Date(conv.updatedAt), 'MMM d, HH:mm')}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function EnquiryList({ enquiries }: { enquiries: Enquiry[] }) {
  if (enquiries.length === 0) {
    return <p className="text-gray-500 text-sm text-center py-4">No enquiries yet</p>;
  }

  return (
    <div className="space-y-3">
      {enquiries.map((enq) => (
        <div key={enq.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{enq.guestName}</p>
            <p className="text-xs text-gray-500">
              {format(new Date(enq.checkInDate), 'MMM d')} - {format(new Date(enq.checkOutDate), 'MMM d')} • {enq.adults} adults
            </p>
          </div>
          <div className="flex items-center gap-2">
            <EnquiryStatusBadge status={enq.status} />
            <span className="text-xs text-gray-500">{format(new Date(enq.createdAt), 'MMM d')}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ServiceRequestList({ requests }: { requests: ServiceRequest[] }) {
  if (requests.length === 0) {
    return <p className="text-gray-500 text-sm text-center py-4">No urgent requests</p>;
  }

  return (
    <div className="space-y-3">
      {requests.map((req) => (
        <div key={req.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{req.service.name}</p>
            <p className="text-xs text-gray-500 truncate">{req.guestName} • {req.guestRoom || 'No room'}</p>
          </div>
          <div className="flex items-center gap-2">
            <PriorityBadge priority={req.priority} />
            <RequestStatusBadge status={req.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ConversationTable({ conversations, onRefresh }: { conversations: Conversation[]; onRefresh: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h3 className="text-lg font-semibold">All Conversations</h3>
        <Button onClick={onRefresh} variant="outline" size="sm">
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="pb-3 font-medium">Guest</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Language</th>
                <th className="pb-3 font-medium">Messages</th>
                <th className="pb-3 font-medium">Last Activity</th>
                <th className="pb-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {conversations.map((conv) => (
                <tr key={conv.id} className="hover:bg-gray-50">
                  <td className="py-3">
                    <p className="font-medium">{conv.guestName || 'Anonymous'}</p>
                    <p className="text-xs text-gray-500">{conv.guestEmail || 'No email'}</p>
                  </td>
                  <td className="py-3"><StatusBadge status={conv.status} /></td>
                  <td className="py-3 text-gray-600">{conv.language.toUpperCase()}</td>
                  <td className="py-3 text-gray-600">{conv.messages?.length || 0}</td>
                  <td className="py-3 text-gray-600">{format(new Date(conv.updatedAt), 'MMM d, HH:mm')}</td>
                  <td className="py-3">
                    <Button variant="ghost" size="sm">View</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {conversations.length === 0 && (
          <div className="text-center py-8 text-gray-500">No conversations found</div>
        )}
      </CardContent>
    </Card>
  );
}

function EnquiryTable({ enquiries, onRefresh }: { enquiries: Enquiry[]; onRefresh: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h3 className="text-lg font-semibold">All Enquiries</h3>
        <Button onClick={onRefresh} variant="outline" size="sm">Refresh</Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="pb-3 font-medium">Guest</th>
                <th className="pb-3 font-medium">Dates</th>
                <th className="pb-3 font-medium">Room Type</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Assigned To</th>
                <th className="pb-3 font-medium">Created</th>
                <th className="pb-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {enquiries.map((enq) => (
                <tr key={enq.id} className="hover:bg-gray-50">
                  <td className="py-3">
                    <p className="font-medium">{enq.guestName}</p>
                    <p className="text-xs text-gray-500">{enq.guestEmail}</p>
                  </td>
                  <td className="py-3 text-gray-600">
                    {format(new Date(enq.checkInDate), 'MMM d')} - {format(new Date(enq.checkOutDate), 'MMM d')}
                  </td>
                  <td className="py-3 text-gray-600">{enq.roomType?.name || 'Not specified'}</td>
                  <td className="py-3"><EnquiryStatusBadge status={enq.status} /></td>
                  <td className="py-3 text-gray-600">{enq.assignedTo?.name || 'Unassigned'}</td>
                  <td className="py-3 text-gray-600">{format(new Date(enq.createdAt), 'MMM d, HH:mm')}</td>
                  <td className="py-3">
                    <Button variant="ghost" size="sm">Manage</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {enquiries.length === 0 && (
          <div className="text-center py-8 text-gray-500">No enquiries found</div>
        )}
      </CardContent>
    </Card>
  );
}

function ServiceRequestTable({ requests, onRefresh }: { requests: ServiceRequest[]; onRefresh: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h3 className="text-lg font-semibold">All Service Requests</h3>
        <Button onClick={onRefresh} variant="outline" size="sm">Refresh</Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="pb-3 font-medium">Service</th>
                <th className="pb-3 font-medium">Guest</th>
                <th className="pb-3 font-medium">Room</th>
                <th className="pb-3 font-medium">Priority</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Assigned To</th>
                <th className="pb-3 font-medium">Created</th>
                <th className="pb-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50">
                  <td className="py-3 font-medium">{req.service.name}</td>
                  <td className="py-3 text-gray-600">{req.guestName}</td>
                  <td className="py-3 text-gray-600">{req.guestRoom || 'N/A'}</td>
                  <td className="py-3"><PriorityBadge priority={req.priority} /></td>
                  <td className="py-3"><RequestStatusBadge status={req.status} /></td>
                  <td className="py-3 text-gray-600">{req.assignedTo?.name || 'Unassigned'}</td>
                  <td className="py-3 text-gray-600">{format(new Date(req.createdAt), 'MMM d, HH:mm')}</td>
                  <td className="py-3">
                    <Button variant="ghost" size="sm">Manage</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {requests.length === 0 && (
          <div className="text-center py-8 text-gray-500">No service requests found</div>
        )}
      </CardContent>
    </Card>
  );
}

function ReportsView({ reports, dateRange, onDateChange, onRefresh }: { reports: any; dateRange: any; onDateChange: any; onRefresh: () => void }) {
  if (!reports) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-gray-500">Loading reports...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h3 className="text-lg font-semibold">Date Range</h3>
          <div className="flex gap-2">
            <Input
              type="date"
              value={format(dateRange.start, 'yyyy-MM-dd')}
              onChange={(e) => onDateChange({ ...dateRange, start: new Date(e.target.value) })}
            />
            <span className="self-center text-gray-500">to</span>
            <Input
              type="date"
              value={format(dateRange.end, 'yyyy-MM-dd')}
              onChange={(e) => onDateChange({ ...dateRange, end: new Date(e.target.value) })}
            />
            <Button onClick={onRefresh} size="sm">Apply</Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <ReportCard title="Total Enquiries" value={reports.enquiryVolume.total} icon={MessageSquare} color="blue" />
        <ReportCard title="Confirmed Bookings" value={reports.conversionRate.confirmed} icon={Calendar} color="green" />
        <ReportCard title="Conversion Rate" value={`${reports.conversionRate.conversionRate.toFixed(1)}%`} icon={TrendingUp} color="purple" />
        <ReportCard title="Chat Handoffs" value={reports.handoffCount.chatHandoffs} icon={Users} color="orange" />
        <ReportCard title="Unresolved Requests" value={reports.unresolvedRequests.total} icon={AlertTriangle} color="red" />
        <ReportCard title="Service Requests" value={reports.serviceRequestVolume.total} icon={Bell} color="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><h3 className="text-lg font-semibold">Enquiry Status Breakdown</h3></CardHeader>
          <CardContent>
            <StatusBreakdown data={reports.enquiryVolume.byStatus} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><h3 className="text-lg font-semibold">Conversation Categories</h3></CardHeader>
          <CardContent>
            <CategoryBreakdown data={reports.categoryBreakdown} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ReportCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: any; color: string }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
    red: 'bg-red-50 text-red-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          </div>
          <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colors[color as keyof typeof colors])}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBreakdown({ data }: { data: Record<string, number> }) {
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-3">
      {Object.entries(data).map(([status, count]) => (
        <div key={status} className="flex items-center justify-between">
          <span className="text-sm text-gray-600 capitalize">{status.replace('_', ' ')}</span>
          <div className="flex items-center gap-2">
            <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full" style={{ width: total > 0 ? `${(count / total) * 100}%` : '0%' }} />
            </div>
            <span className="text-sm font-medium text-gray-900 w-10 text-right">{count}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryBreakdown({ data }: { data: { category: string; count: number }[] }) {
  return (
    <div className="space-y-3">
      {data.map((item) => (
        <div key={item.category} className="flex items-center justify-between">
          <span className="text-sm text-gray-600 capitalize">{item.category}</span>
          <span className="text-sm font-medium text-gray-900">{item.count}</span>
        </div>
      ))}
      {data.length === 0 && <p className="text-gray-500 text-sm text-center py-4">No category data</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: Conversation['status'] }) {
  const colors: Record<string, string> = {
    ACTIVE: 'bg-green-100 text-green-800',
    WAITING_STAFF: 'bg-yellow-100 text-yellow-800',
    RESOLVED: 'bg-blue-100 text-blue-800',
    CLOSED: 'bg-gray-100 text-gray-800',
    ESCALATED: 'bg-red-100 text-red-800',
  };
  return (
    <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', colors[status])}>
      {status.replace('_', ' ')}
    </span>
  );
}

function EnquiryStatusBadge({ status }: { status: Enquiry['status'] }) {
  const colors: Record<string, string> = {
    PENDING: 'bg-gray-100 text-gray-800',
    AVAILABILITY_CHECKING: 'bg-blue-100 text-blue-800',
    AVAILABLE: 'bg-green-100 text-green-800',
    UNAVAILABLE: 'bg-red-100 text-red-800',
    ENQUIRY_SENT: 'bg-yellow-100 text-yellow-800',
    CONFIRMED: 'bg-blue-100 text-blue-800',
    CANCELLED: 'bg-gray-100 text-gray-800',
    EXPIRED: 'bg-red-100 text-red-800',
  };
  return (
    <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', colors[status])}>
      {status.replace('_', ' ')}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: ServiceRequest['priority'] }) {
  const colors: Record<string, string> = {
    LOW: 'bg-gray-100 text-gray-800',
    MEDIUM: 'bg-blue-100 text-blue-800',
    HIGH: 'bg-yellow-100 text-yellow-800',
    URGENT: 'bg-red-100 text-red-800',
  };
  return (
    <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', colors[priority])}>
      {priority}
    </span>
  );
}

function RequestStatusBadge({ status }: { status: ServiceRequest['status'] }) {
  const colors: Record<string, string> = {
    PENDING: 'bg-gray-100 text-gray-800',
    ASSIGNED: 'bg-blue-100 text-blue-800',
    IN_PROGRESS: 'bg-yellow-100 text-yellow-800',
    RESOLVED: 'bg-green-100 text-green-800',
    CANCELLED: 'bg-gray-100 text-gray-800',
  };
  return (
    <span className={clsx('px-2 py-0.5 text-xs font-medium rounded-full', colors[status])}>
      {status.replace('_', ' ')}
    </span>
  );
}