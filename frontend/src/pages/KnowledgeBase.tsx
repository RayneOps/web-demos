import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { knowledgeApi } from '../services/api';
import { Faq, Policy } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Select } from '../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { Loader2, Plus, Edit2, Trash2, Search, FileText, Shield, Save, X } from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from '../utils/toast';

const faqSchema = z.object({
  question: z.string().min(1, 'Question is required').max(500),
  answer: z.string().min(1, 'Answer is required').max(5000),
  category: z.string().min(1, 'Category is required'),
  language: z.string().length(2).default('en'),
  tags: z.array(z.string()).optional(),
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

const policySchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  content: z.string().min(1, 'Content is required').max(10000),
  category: z.string().min(1, 'Category is required').max(100),
  language: z.string().length(2).default('en'),
  isActive: z.boolean().default(true),
});

type FaqForm = z.infer<typeof faqSchema>;
type PolicyForm = z.infer<typeof policySchema>;

export function KnowledgeBase() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [policyCategories, setPolicyCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeFaq, setActiveFaq] = useState<Faq | null>(null);
  const [activePolicy, setActivePolicy] = useState<Policy | null>(null);
  const [showFaqForm, setShowFaqForm] = useState(false);
  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'faqs' | 'policies'>('faqs');

  const faqForm = useForm<FaqForm>({
    resolver: zodResolver(faqSchema),
    defaultValues: { question: '', answer: '', category: '', language: 'en', tags: [], isPublished: true, sortOrder: 0 },
  });

  const policyForm = useForm<PolicyForm>({
    resolver: zodResolver(policySchema),
    defaultValues: { title: '', content: '', category: '', language: 'en', isActive: true },
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [faqsData, policiesData, faqCats, policyCats] = await Promise.all([
        knowledgeApi.getFaqs({ published: true }),
        knowledgeApi.getPolicies({ active: true }),
        knowledgeApi.getFaqCategories(),
        knowledgeApi.getPolicyCategories(),
      ]);
      setFaqs(faqsData);
      setPolicies(policiesData);
      setCategories(faqCats);
      setPolicyCategories(policyCats);
    } catch (error) {
      toast.error('Failed to load knowledge base');
    } finally {
      setLoading(false);
    }
  };

  const filteredFaqs = faqs.filter(faq =>
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredPolicies = policies.filter(policy =>
    policy.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    policy.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    policy.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const onFaqSubmit = async (data: FaqForm) => {
    setSaving(true);
    try {
      if (activeFaq) {
        const updated = await knowledgeApi.updateFaq(activeFaq.id, data);
        setFaqs(faqs.map(f => f.id === updated.id ? updated : f));
        toast.success('FAQ updated');
      } else {
        const created = await knowledgeApi.createFaq(data);
        setFaqs([created, ...faqs]);
        if (!categories.includes(data.category)) setCategories([...categories, data.category]);
        toast.success('FAQ created');
      }
      setShowFaqForm(false);
      setActiveFaq(null);
      faqForm.reset({ question: '', answer: '', category: '', language: 'en', tags: [], isPublished: true, sortOrder: 0 });
    } catch (error) {
      toast.error('Failed to save FAQ');
    } finally {
      setSaving(false);
    }
  };

  const onPolicySubmit = async (data: PolicyForm) => {
    setSaving(true);
    try {
      if (activePolicy) {
        const updated = await knowledgeApi.updatePolicy(activePolicy.id, data);
        setPolicies(policies.map(p => p.id === updated.id ? updated : p));
        toast.success('Policy updated');
      } else {
        const created = await knowledgeApi.createPolicy(data);
        setPolicies([created, ...policies]);
        if (!policyCategories.includes(data.category)) setPolicyCategories([...policyCategories, data.category]);
        toast.success('Policy created');
      }
      setShowPolicyForm(false);
      setActivePolicy(null);
      policyForm.reset({ title: '', content: '', category: '', language: 'en', isActive: true });
    } catch (error) {
      toast.error('Failed to save policy');
    } finally {
      setSaving(false);
    }
  };

  const deleteFaq = async (id: string) => {
    if (!confirm('Delete this FAQ?')) return;
    try {
      await knowledgeApi.deleteFaq(id);
      setFaqs(faqs.filter(f => f.id !== id));
      toast.success('FAQ deleted');
    } catch (error) {
      toast.error('Failed to delete FAQ');
    }
  };

  const deletePolicy = async (id: string) => {
    if (!confirm('Delete this policy?')) return;
    try {
      await knowledgeApi.deletePolicy(id);
      setPolicies(policies.filter(p => p.id !== id));
      toast.success('Policy deleted');
    } catch (error) {
      toast.error('Failed to delete policy');
    }
  };

  const editFaq = (faq: Faq) => {
    setActiveFaq(faq);
    faqForm.reset({
      question: faq.question,
      answer: faq.answer,
      category: faq.category,
      language: faq.language,
      tags: faq.tags,
      isPublished: faq.isPublished,
      sortOrder: faq.sortOrder,
    });
    setShowFaqForm(true);
  };

  const editPolicy = (policy: Policy) => {
    setActivePolicy(policy);
    policyForm.reset({
      title: policy.title,
      content: policy.content,
      category: policy.category,
      language: policy.language,
      isActive: policy.isActive,
    });
    setShowPolicyForm(true);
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
          <h1 className="text-2xl font-bold text-gray-900">Knowledge Base</h1>
          <p className="text-gray-500">Manage FAQs and policies for the AI assistant</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="faqs">
            <FileText className="w-4 h-4 mr-2" />
            FAQs ({faqs.length})
          </TabsTrigger>
          <TabsTrigger value="policies">
            <Shield className="w-4 h-4 mr-2" />
            Policies ({policies.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="faqs" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                placeholder="Search FAQs..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => { setActiveFaq(null); faqForm.reset({ question: '', answer: '', category: '', language: 'en', tags: [], isPublished: true, sortOrder: 0 }); setShowFaqForm(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add FAQ
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredFaqs.length === 0 ? (
              <Card className="col-span-full text-center py-12">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">{searchQuery ? 'No FAQs match your search' : 'No FAQs created yet'}</p>
                {!searchQuery && (
                  <Button className="mt-4" onClick={() => { setActiveFaq(null); faqForm.reset({ question: '', answer: '', category: '', language: 'en', tags: [], isPublished: true, sortOrder: 0 }); setShowFaqForm(true); }}>
                    Create Your First FAQ
                  </Button>
                )}
              </Card>
            ) : (
              filteredFaqs.map(faq => (
                <Card key={faq.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded capitalize">{faq.category}</span>
                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">{faq.language.toUpperCase()}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => editFaq(faq)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteFaq(faq.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                    <h3 className="font-medium text-gray-900 mb-2">{faq.question}</h3>
                    <p className="text-sm text-gray-600 line-clamp-3">{faq.answer}</p>
                    {faq.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {faq.tags.map(tag => (
                          <span key={tag} className="px-2 py-0.5 text-xs bg-gray-50 text-gray-600 rounded">{tag}</span>
                        ))}
                      </div>
                    )}
                    <p className="mt-2 text-xs text-gray-400">Sort: {faq.sortOrder}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="policies" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                placeholder="Search policies..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => { setActivePolicy(null); policyForm.reset({ title: '', content: '', category: '', language: 'en', isActive: true }); setShowPolicyForm(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Policy
            </Button>
          </div>

          <div className="space-y-4">
            {filteredPolicies.length === 0 ? (
              <Card className="text-center py-12">
                <Shield className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">{searchQuery ? 'No policies match your search' : 'No policies created yet'}</p>
                {!searchQuery && (
                  <Button className="mt-4" onClick={() => { setActivePolicy(null); policyForm.reset({ title: '', content: '', category: '', language: 'en', isActive: true }); setShowPolicyForm(true); }}>
                    Create Your First Policy
                  </Button>
                )}
              </Card>
            ) : (
              filteredPolicies.map(policy => (
                <Card key={policy.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded capitalize">{policy.category}</span>
                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded ml-1">{policy.language.toUpperCase()}</span>
                        {policy.isActive && <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded ml-1">Active</span>}
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => editPolicy(policy)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deletePolicy(policy.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                    <h3 className="font-medium text-gray-900 mb-2">{policy.title}</h3>
                    <p className="text-sm text-gray-600 line-clamp-2">{policy.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {showFaqForm && (
        <FaqModal
          form={faqForm}
          categories={categories}
          onSubmit={onFaqSubmit}
          onClose={() => { setShowFaqForm(false); setActiveFaq(null); }}
          loading={saving}
          title={activeFaq ? 'Edit FAQ' : 'Add FAQ'}
        />
      )}

      {showPolicyForm && (
        <PolicyModal
          form={policyForm}
          categories={policyCategories}
          onSubmit={onPolicySubmit}
          onClose={() => { setShowPolicyForm(false); setActivePolicy(null); }}
          loading={saving}
          title={activePolicy ? 'Edit Policy' : 'Add Policy'}
        />
      )}
    </div>
  );
}

function FaqModal({ form, categories, onSubmit, onClose, loading, title }: { form: any; categories: string[]; onSubmit: any; onClose: any; loading: boolean; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <CardHeader className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="w-5 h-5" /></Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Question" {...form.register('question')} error={form.formState.errors.question?.message} placeholder="What time is check-in?" />
            <Textarea label="Answer" {...form.register('answer')} error={form.formState.errors.answer?.message} placeholder="Check-in is at 3:00 PM..." rows={4} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Category"
                options={categories.map(c => ({ value: c, label: c })).concat([{ value: 'general', label: 'General' }, { value: 'amenities', label: 'Amenities' }, { value: 'parking', label: 'Parking' }, { value: 'pets', label: 'Pets' }, { value: 'cancellation', label: 'Cancellation' }, { value: 'dining', label: 'Dining' }, { value: 'accessibility', label: 'Accessibility' }])}
                {...form.register('category')}
                error={form.formState.errors.category?.message}
              />
              <Input label="Language" {...form.register('language')} error={form.formState.errors.language?.message} placeholder="en" maxLength={2} />
            </div>
            <Input label="Tags (comma-separated)" {...form.register('tags', { valueAsArray: (v) => v.split(',').map(s => s.trim()) })} placeholder="check-in, times, arrival" />
            <div className="grid grid-cols-3 gap-4">
              <Input label="Sort Order" type="number" {...form.register('sortOrder', { valueAsNumber: true })} error={form.formState.errors.sortOrder?.message} />
              <div className="flex items-center gap-2 pt-6">
                <input type="checkbox" id="published" {...form.register('isPublished')} className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <label htmlFor="published" className="text-sm text-gray-700">Published</label>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={loading} className="flex-1">Save</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function PolicyModal({ form, categories, onSubmit, onClose, loading, title }: { form: any; categories: string[]; onSubmit: any; onClose: any; loading: boolean; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <CardHeader className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="w-5 h-5" /></Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Title" {...form.register('title')} error={form.formState.errors.title?.message} placeholder="Cancellation Policy" />
            <Select
              label="Category"
              options={categories.map(c => ({ value: c, label: c })).concat([{ value: 'cancellation', label: 'Cancellation' }, { value: 'pets', label: 'Pets' }, { value: 'parking', label: 'Parking' }, { value: 'general', label: 'General' }, { value: 'accessibility', label: 'Accessibility' }, { value: 'dining', label: 'Dining' }, { value: 'smoking', label: 'Smoking' }])}
              {...form.register('category')}
              error={form.formState.errors.category?.message}
            />
            <Input label="Language" {...form.register('language')} error={form.formState.errors.language?.message} placeholder="en" maxLength={2} />
            <Textarea label="Content" {...form.register('content')} error={form.formState.errors.content?.message} placeholder="Free cancellation up to 24 hours before check-in..." rows={6} />
            <div className="flex items-center gap-2 pt-2">
              <input type="checkbox" id="active" {...form.register('isActive')} className="w-4 h-4 text-blue-600 rounded border-gray-300" />
              <label htmlFor="active" className="text-sm text-gray-700">Active</label>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={loading} className="flex-1">Save</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}