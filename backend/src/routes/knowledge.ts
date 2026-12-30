import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

const faqSchema = z.object({
  question: z.string().min(1).max(500),
  answer: z.string().min(1).max(5000),
  category: z.string().min(1).max(100),
  language: z.string().length(2).optional(),
  tags: z.array(z.string()).optional(),
  isPublished: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

router.get('/faqs', authenticate, async (req: AuthRequest, res) => {
  try {
    const { category, language, published } = req.query;
    const where: any = { hotelId: req.user!.hotelId };
    if (category) where.category = category;
    if (language) where.language = language;
    if (published !== undefined) where.isPublished = published === 'true';

    const faqs = await prisma.faq.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(faqs);
  } catch (error) {
    console.error('Get FAQs error:', error);
    res.status(500).json({ error: 'Failed to fetch FAQs' });
  }
});

router.get('/faqs/categories', authenticate, async (req: AuthRequest, res) => {
  try {
    const categories = await prisma.faq.findMany({
      where: { hotelId: req.user!.hotelId, isPublished: true },
      select: { category: true },
      distinct: ['category'],
    });
    res.json(categories.map(c => c.category));
  } catch (error) {
    console.error('Get FAQ categories error:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.post('/faqs', authenticate, validate(faqSchema), async (req: AuthRequest, res) => {
  try {
    const faq = await prisma.faq.create({
      data: { ...req.body, hotelId: req.user!.hotelId },
    });
    res.status(201).json(faq);
  } catch (error) {
    console.error('Create FAQ error:', error);
    res.status(500).json({ error: 'Failed to create FAQ' });
  }
});

router.put('/faqs/:id', authenticate, validate(faqSchema.partial()), async (req: AuthRequest, res) => {
  try {
    const faq = await prisma.faq.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: req.body,
    });
    res.json(faq);
  } catch (error) {
    console.error('Update FAQ error:', error);
    res.status(500).json({ error: 'Failed to update FAQ' });
  }
});

router.delete('/faqs/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.faq.delete({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Delete FAQ error:', error);
    res.status(500).json({ error: 'Failed to delete FAQ' });
  }
});

const policySchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(10000),
  category: z.string().min(1).max(100),
  language: z.string().length(2).optional(),
  isActive: z.boolean().optional(),
});

router.get('/policies', authenticate, async (req: AuthRequest, res) => {
  try {
    const { category, language, active } = req.query;
    const where: any = { hotelId: req.user!.hotelId };
    if (category) where.category = category;
    if (language) where.language = language;
    if (active !== undefined) where.isActive = active === 'true';

    const policies = await prisma.policy.findMany({
      where,
      orderBy: [{ category: 'asc' }, { title: 'asc' }],
    });
    res.json(policies);
  } catch (error) {
    console.error('Get policies error:', error);
    res.status(500).json({ error: 'Failed to fetch policies' });
  }
});

router.get('/policies/categories', authenticate, async (req: AuthRequest, res) => {
  try {
    const categories = await prisma.policy.findMany({
      where: { hotelId: req.user!.hotelId, isActive: true },
      select: { category: true },
      distinct: ['category'],
    });
    res.json(categories.map(c => c.category));
  } catch (error) {
    console.error('Get policy categories error:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.post('/policies', authenticate, validate(policySchema), async (req: AuthRequest, res) => {
  try {
    const policy = await prisma.policy.create({
      data: { ...req.body, hotelId: req.user!.hotelId },
    });
    res.status(201).json(policy);
  } catch (error) {
    console.error('Create policy error:', error);
    res.status(500).json({ error: 'Failed to create policy' });
  }
});

router.put('/policies/:id', authenticate, validate(policySchema.partial()), async (req: AuthRequest, res) => {
  try {
    const policy = await prisma.policy.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: req.body,
    });
    res.json(policy);
  } catch (error) {
    console.error('Update policy error:', error);
    res.status(500).json({ error: 'Failed to update policy' });
  }
});

router.delete('/policies/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.policy.delete({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Delete policy error:', error);
    res.status(500).json({ error: 'Failed to delete policy' });
  }
});

export default router;