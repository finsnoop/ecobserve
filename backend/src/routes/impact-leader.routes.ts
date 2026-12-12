import { Router } from 'express';
import { aiBudget } from '../middleware/ai-budget';
import * as impactLeaderController from '../controllers/impact-leader.controller';
import * as chatbotController from '../controllers/chatbot.controller';
import { authenticate, requireOrganization } from '../middleware/auth';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';
import { requireTier } from '../middleware/subscription';
import { uuidParams } from '../middleware/params';
import openaiService from '../services/openai.service';

/** AI-generated content needs an OpenAI key; without one, say so instead of failing with 500. */
const aiReady = (_req: any, res: any, next: any) =>
  openaiService.isConfigured() ? next() : res.status(503).json({ error: 'AI-generated research and reports are not available right now.' });

const router = uuidParams(Router());

/**
 * All Impact Leader routes require authentication and Impact Leader tier
 */
router.use(authenticate, loadUserPermissions, requireOrganization);
router.use(requireTier('impact'));

/**
 * @route   GET /api/impact-leader/dashboard
 * @desc    Get comprehensive impact dashboard with visual analytics
 * @access  Impact Leader tier
 */
router.get('/dashboard', requirePermission('event:read'), impactLeaderController.getDashboard);

/**
 * @route   POST /api/impact-leader/research
 * @desc    Generate AI-powered industry research and benchmarking
 * @access  Impact Leader tier
 */
router.post('/research', requirePermission('event:update'), aiReady, aiBudget, impactLeaderController.generateResearch);

/**
 * @route   GET /api/impact-leader/chat/history
 * @desc    Get conversation history
 * @access  Impact Leader tier
 */
router.get('/chat/history', requirePermission('event:read'), chatbotController.getConversationHistory);

/**
 * @route   POST /api/impact-leader/chat
 * @desc    Send message to AI chatbot
 * @access  Impact Leader tier
 */
router.post('/chat', requirePermission('event:read'), aiBudget, chatbotController.sendMessage);

/**
 * @route   DELETE /api/impact-leader/chat
 * @desc    Clear conversation history
 * @access  Impact Leader tier
 */
router.delete('/chat', requirePermission('event:read'), chatbotController.clearConversation);

/**
 * @route   GET /api/impact-leader/chat/suggestions
 * @desc    Get suggested questions for chatbot
 * @access  Impact Leader tier
 */
router.get('/chat/suggestions', requirePermission('event:read'), chatbotController.getSuggestedQuestions);

/**
 * @route   GET /api/impact-leader/monitor/:eventId
 * @desc    Monitor event and get real-time scorecard with alerts
 * @access  Impact Leader tier
 */
router.get('/monitor/:eventId', requirePermission('event:read'), impactLeaderController.monitorEvent);

/**
 * @route   POST /api/impact-leader/reports/generate
 * @desc    Generate executive report for board meetings
 * @access  Impact Leader tier
 */
router.post('/reports/generate', requirePermission('report:export'), aiReady, aiBudget, impactLeaderController.generateReport);

/**
 * @route   POST /api/impact-leader/badge/generate
 * @desc    Generate sustainability badge/certification
 * @access  Impact Leader tier
 */
router.post('/badge/generate', requirePermission('event:update'), impactLeaderController.generateBadge);

/**
 * @route   GET /api/impact-leader/badge/:badgeId/embed
 * @desc    Get embeddable code for sustainability badge
 * @access  Impact Leader tier
 */
router.get('/badge/:badgeId/embed', requirePermission('event:read'), impactLeaderController.getBadgeEmbed);

/**
 * @route   GET /api/impact-leader/weather
 * @desc    Get weather data for event location
 * @access  Impact Leader tier
 */
router.get('/weather', requirePermission('event:read'), impactLeaderController.getWeather);

export default router;

