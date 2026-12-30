import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { hotelApi } from '../services/api';
import { Hotel } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { Loader2, Save, Building2, Bed, Wifi, Utensils, Car, Shield, Users, Plus, Trash2, Edit2 } from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from '../utils/toast';

const hotelSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email(),
  checkInTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  checkOutTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  timezone: z.string().min(1),
  currency: z.string().length(3),
  supportedLanguages: z.array(z.string()).min(1),
  responseTone: z.enum(['professional', 'friendly', 'casual', 'formal']),
});

const roomTypeSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  capacity: z.number().int().min(1).max(10),
  basePrice: z.number().positive(),
  amenities: z.array(z.string()).optional(),
});

type HotelForm = z.infer<typeof hotelSchema>;
type RoomTypeForm = z.infer<typeof roomTypeSchema>;

export function HotelSettings() {
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [amenities, setAmenities] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeRoomType, setActiveRoomType] = useState<any | null>(null);
  const [showRoomTypeForm, setShowRoomTypeForm] = useState(false);

  const hotelForm = useForm<HotelForm>({
    resolver: zodResolver(hotelSchema),
  });

  const roomTypeForm = useForm<RoomTypeForm>({
    resolver: zodResolver(roomTypeSchema),
    defaultValues: { name: '', description: '', capacity: 2, basePrice: 100, amenities: [] },
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [hotelData, roomTypesData, amenitiesData, servicesData] = await Promise.all([
        hotelApi.get(),
        hotelApi.getRoomTypes(),
        hotelApi.getAmenities(),
        hotelApi.getServices(),
      ]);
      setHotel(hotelData);
      setRoomTypes(roomTypesData);
      setAmenities(amenitiesData);
      setServices(servicesData);

      if (hotelData) {
        hotelForm.reset({
          name: hotelData.name,
          address: hotelData.address,
          city: hotelData.city,
          country: hotelData.country,
          phone: hotelData.phone,
          email: hotelData.email,
          checkInTime: hotelData.checkInTime,
          checkOutTime: hotelData.checkOutTime,
          timezone: hotelData.timezone,
          currency: hotelData.currency,
          supportedLanguages: hotelData.supportedLanguages,
          responseTone: hotelData.responseTone,
        });
      }
    } catch (error) {
      toast.error('Failed to load hotel data');
    } finally {
      setLoading(false);
    }
  };

  const onHotelSubmit = async (data: HotelForm) => {
    setSaving(true);
    try {
      const updated = await hotelApi.update(data);
      setHotel(updated);
      toast.success('Hotel settings saved');
    } catch (error) {
      toast.error('Failed to save hotel settings');
    } finally {
      setSaving(false);
    }
  };

  const onRoomTypeSubmit = async (data: RoomTypeForm) => {
    setSaving(true);
    try {
      if (activeRoomType) {
        const updated = await hotelApi.updateRoomType(activeRoomType.id, data);
        setRoomTypes(roomTypes.map(rt => rt.id === updated.id ? updated : rt));
        toast.success('Room type updated');
      } else {
        const created = await hotelApi.createRoomType(data);
        setRoomTypes([...roomTypes, created]);
        toast.success('Room type created');
      }
      setShowRoomTypeForm(false);
      setActiveRoomType(null);
      roomTypeForm.reset({ name: '', description: '', capacity: 2, basePrice: 100, amenities: [] });
    } catch (error) {
      toast.error('Failed to save room type');
    } finally {
      setSaving(false);
    }
  };

  const deleteRoomType = async (id: string) => {
    if (!confirm('Delete this room type?')) return;
    try {
      await hotelApi.deleteRoomType(id);
      setRoomTypes(roomTypes.filter(rt => rt.id !== id));
      toast.success('Room type deleted');
    } catch (error) {
      toast.error('Failed to delete room type');
    }
  };

  const editRoomType = (rt: any) => {
    setActiveRoomType(rt);
    roomTypeForm.reset({
      name: rt.name,
      description: rt.description || '',
      capacity: rt.capacity,
      basePrice: parseFloat(rt.basePrice),
      amenities: rt.amenities || [],
    });
    setShowRoomTypeForm(true);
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
          <h1 className="text-2xl font-bold text-gray-900">Hotel Settings</h1>
          <p className="text-gray-500">Manage your hotel profile, room types, amenities, and services</p>
        </div>
      </div>

      <Tabs defaultValue="profile" onValueChange={() => {}}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="rooms">Room Types</TabsTrigger>
          <TabsTrigger value="amenities">Amenities</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Hotel Profile
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={hotelForm.handleSubmit(onHotelSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label="Hotel Name" {...hotelForm.register('name')} error={hotelForm.formState.errors.name?.message} />
                  <Input label="Email" type="email" {...hotelForm.register('email')} error={hotelForm.formState.errors.email?.message} />
                </div>
                <Input label="Address" {...hotelForm.register('address')} error={hotelForm.formState.errors.address?.message} />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input label="City" {...hotelForm.register('city')} error={hotelForm.formState.errors.city?.message} />
                  <Input label="Country" {...hotelForm.register('country')} error={hotelForm.formState.errors.country?.message} />
                  <Input label="Phone" {...hotelForm.register('phone')} error={hotelForm.formState.errors.phone?.message} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input label="Check-in Time" type="time" {...hotelForm.register('checkInTime')} error={hotelForm.formState.errors.checkInTime?.message} />
                  <Input label="Check-out Time" type="time" {...hotelForm.register('checkOutTime')} error={hotelForm.formState.errors.checkOutTime?.message} />
                  <Input label="Timezone" {...hotelForm.register('timezone')} error={hotelForm.formState.errors.timezone?.message} placeholder="UTC" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input label="Currency" {...hotelForm.register('currency')} error={hotelForm.formState.errors.currency?.message} placeholder="USD" />
                  <Select
                    label="Response Tone"
                    options={[
                      { value: 'professional', label: 'Professional' },
                      { value: 'friendly', label: 'Friendly' },
                      { value: 'casual', label: 'Casual' },
                      { value: 'formal', label: 'Formal' },
                    ]}
                    {...hotelForm.register('responseTone')}
                    error={hotelForm.formState.errors.responseTone?.message}
                  />
                  <Input label="Supported Languages (comma-separated)" {...hotelForm.register('supportedLanguages')} error={hotelForm.formState.errors.supportedLanguages?.message} placeholder="en,es,fr" />
                </div>
                <Button type="submit" loading={saving}>
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Bed className="w-5 h-5" />
              Room Types
            </h2>
            <Button onClick={() => { setActiveRoomType(null); roomTypeForm.reset({ name: '', description: '', capacity: 2, basePrice: 100, amenities: [] }); setShowRoomTypeForm(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Room Type
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {roomTypes.map((rt) => (
              <Card key={rt.id} className="relative">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-gray-900">{rt.name}</h3>
                      <p className="text-sm text-gray-500">${parseFloat(rt.basePrice).toFixed(2)} / night</p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => editRoomType(rt)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => deleteRoomType(rt.id)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                  {rt.description && <p className="text-sm text-gray-600 mb-3">{rt.description}</p>}
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                    <span>Capacity: {rt.capacity} guests</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(rt.amenities || []).slice(0, 5).map((a: string) => (
                      <span key={a} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">{a}</span>
                    ))}
                    {(rt.amenities || []).length > 5 && (
                      <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded">+{(rt.amenities || []).length - 5} more</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {roomTypes.length === 0 && (
              <Card className="col-span-full text-center py-12">
                <Bed className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No room types configured yet</p>
                <Button className="mt-4" onClick={() => { setActiveRoomType(null); roomTypeForm.reset({ name: '', description: '', capacity: 2, basePrice: 100, amenities: [] }); setShowRoomTypeForm(true); }}>
                  Add Your First Room Type
                </Button>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="amenities" className="space-y-6">
          <AmenityManager amenities={amenities} setAmenities={setAmenities} />
        </TabsContent>

        <TabsContent value="services" className="space-y-6">
          <ServiceManager services={services} setServices={setServices} />
        </TabsContent>
      </Tabs>

      {showRoomTypeForm && (
        <RoomTypeModal
          form={roomTypeForm}
          onSubmit={onRoomTypeSubmit}
          onClose={() => { setShowRoomTypeForm(false); setActiveRoomType(null); }}
          loading={saving}
          title={activeRoomType ? 'Edit Room Type' : 'Add Room Type'}
        />
      )}
    </div>
  );
}

function AmenityManager({ amenities, setAmenities }: { amenities: any[]; setAmenities: React.Dispatch<React.SetStateAction<any[]>> }) {
  const [newAmenity, setNewAmenity] = useState({ name: '', category: '', icon: '' });
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    if (!newAmenity.name || !newAmenity.category) return;
    setAdding(true);
    try {
      const created = await hotelApi.createAmenity(newAmenity);
      setAmenities([...amenities, created]);
      setNewAmenity({ name: '', category: '', icon: '' });
    } catch (error) {
      toast.error('Failed to add amenity');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this amenity?')) return;
    try {
      await hotelApi.deleteAmenity(id);
      setAmenities(amenities.filter(a => a.id !== id));
    } catch (error) {
      toast.error('Failed to delete amenity');
    }
  };

  const categories = [...new Set(amenities.map(a => a.category))].sort();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Wifi className="w-5 h-5" />
          Amenities
        </h2>
        <Button variant="outline" size="sm" onClick={() => setNewAmenity({ ...newAmenity, name: '', category: '', icon: '' })}>Add Amenity</Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
            <Input label="Name" value={newAmenity.name} onChange={e => setNewAmenity({ ...newAmenity, name: e.target.value })} placeholder="Free WiFi" />
            <Input label="Category" value={newAmenity.category} onChange={e => setNewAmenity({ ...newAmenity, category: e.target.value })} placeholder="connectivity" list="categories" />
            <datalist id="categories">
              {categories.map(c => <option key={c} value={c} />)}
            </datalist>
            <Input label="Icon (optional)" value={newAmenity.icon} onChange={e => setNewAmenity({ ...newAmenity, icon: e.target.value })} placeholder="wifi" />
          </div>
          <Button onClick={handleAdd} loading={adding} disabled={!newAmenity.name || !newAmenity.category}>
            Add Amenity
          </Button>
        </CardContent>
      </Card>

      {categories.map(category => (
        <Card key={category} className="mt-4">
          <CardHeader>
            <h3 className="font-medium capitalize">{category}</h3>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {amenities.filter(a => a.category === category).map(a => (
                <span key={a.id} className="flex items-center gap-1 px-3 py-1 bg-gray-50 border border-gray-200 rounded-lg text-sm">
                  {a.icon && <span className="text-gray-400">{a.icon}</span>}
                  {a.name}
                  <Button variant="ghost" size="sm" className="p-0.5" onClick={() => handleDelete(a.id)}>
                    <Trash2 className="w-3 h-3 text-red-500" />
                  </Button>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ServiceManager({ services, setServices }: { services: any[]; setServices: React.Dispatch<React.SetStateAction<any[]>> }) {
  const [newService, setNewService] = useState({ name: '', description: '', category: '' });
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    if (!newService.name || !newService.category) return;
    setAdding(true);
    try {
      const created = await hotelApi.createService(newService);
      setServices([...services, created]);
      setNewService({ name: '', description: '', category: '' });
    } catch (error) {
      toast.error('Failed to add service');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this service?')) return;
    try {
      await hotelApi.deleteService(id);
      setServices(services.filter(s => s.id !== id));
    } catch (error) {
      toast.error('Failed to delete service');
    }
  };

  const handleToggle = async (service: any) => {
    try {
      await hotelApi.updateService(service.id, { ...service, isActive: !service.isActive });
      setServices(services.map(s => s.id === service.id ? { ...s, isActive: !s.isActive } : s));
    } catch (error) {
      toast.error('Failed to update service');
    }
  };

  const categories = [...new Set(services.map(s => s.category))].sort();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Utensils className="w-5 h-5" />
          Services
        </h2>
      </div>

      <Card>
        <CardHeader>
          <h3 className="font-medium">Add New Service</h3>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <Input label="Name" value={newService.name} onChange={e => setNewService({ ...newService, name: e.target.value })} placeholder="Housekeeping" />
            <Input label="Category" value={newService.category} onChange={e => setNewService({ ...newService, category: e.target.value })} placeholder="housekeeping" list="service-categories" />
            <datalist id="service-categories">
              {categories.map(c => <option key={c} value={c} />)}
            </datalist>
          </div>
          <Textarea label="Description" value={newService.description} onChange={e => setNewService({ ...newService, description: e.target.value })} placeholder="Daily room cleaning..." rows={2} />
          <Button onClick={handleAdd} loading={adding} disabled={!newService.name || !newService.category} className="mt-4">
            Add Service
          </Button>
        </CardContent>
      </Card>

      {categories.map(category => (
        <Card key={category} className="mt-4">
          <CardHeader>
            <h3 className="font-medium capitalize">{category}</h3>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {services.filter(s => s.category === category).map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={s.isActive}
                      onChange={() => handleToggle(s)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                    />
                    <div>
                      <p className="font-medium text-gray-900">{s.name}</p>
                      {s.description && <p className="text-sm text-gray-500">{s.description}</p>}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(s.id)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function RoomTypeModal({ form, onSubmit, onClose, loading, title }: { form: any; onSubmit: any; onClose: any; loading: boolean; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <CardHeader>
          <h3 className="text-lg font-semibold">{title}</h3>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Name" {...form.register('name')} error={form.formState.errors.name?.message} placeholder="Deluxe Suite" />
            <Textarea label="Description" {...form.register('description')} error={form.formState.errors.description?.message} placeholder="Spacious room with king bed..." rows={3} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Capacity" type="number" {...form.register('capacity', { valueAsNumber: true })} error={form.formState.errors.capacity?.message} min="1" max="10" />
              <Input label="Base Price" type="number" step="0.01" {...form.register('basePrice', { valueAsNumber: true })} error={form.formState.errors.basePrice?.message} min="1" placeholder="199.00" />
            </div>
            <Input label="Amenities (comma-separated)" {...form.register('amenities', { valueAsArray: (v) => v.split(',').map(s => s.trim()) })} placeholder="WiFi, TV, Balcony" />
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={loading} className="flex-1">
                {form.watch('name') ? 'Update' : 'Create'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}