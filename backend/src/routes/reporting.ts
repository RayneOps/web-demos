import { Router } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../middleware/auth';
import { ReportingService } from '../services/reporting';

const router = Router();

const periodSchema = z.object({
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
});

router.get('/enquiry-volume', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getEnquiryVolume({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get enquiry volume error:', error);
    res.status(500).json({ error: 'Failed to fetch enquiry volume' });
  }
});

router.get('/category-breakdown', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getCategoryBreakdown({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get category breakdown error:', error);
    res.status(500).json({ error: 'Failed to fetch category breakdown' });
  }
});

router.get('/response-status', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getResponseStatus({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get response status error:', error);
    res.status(500).json({ error: 'Failed to fetch response status' });
  }
});

router.get('/handoff-count', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getHandoffCount({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get handoff count error:', error);
    res.status(500).json({ error: 'Failed to fetch handoff count' });
  }
});

router.get('/unresolved', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getUnresolvedRequests({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get unresolved requests error:', error);
    res.status(500).json({ error: 'Failed to fetch unresolved requests' });
  }
});

router.get('/service-volume', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getServiceRequestVolume({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get service request volume error:', error);
    res.status(500).json({ error: 'Failed to fetch service request volume' });
  }
});

router.get('/conversion', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getConversionRate({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get conversion rate error:', error);
    res.status(500).json({ error: 'Failed to fetch conversion rate' });
  }
});

router.get('/full', authenticate, async (req: AuthRequest, res) => {
  try {
    const { periodStart, periodEnd } = req.query;
    const reporting = new ReportingService(req.user!.hotelId);
    const data = await reporting.getFullReport({
      hotelId: req.user!.hotelId,
      periodStart: periodStart ? new Date(periodStart as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: periodEnd ? new Date(periodEnd as string) : new Date(),
    });
    res.json(data);
  } catch (error) {
    console.error('Get full report error:', error);
    res.status(500).json({ error: 'Failed to fetch full report' });
  }
});

export default router;