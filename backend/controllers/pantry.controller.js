const axios = require('axios');
const PantrySession = require('../models/PantrySession.model');
const Recommendation = require('../models/Recommendation.model');
const Measurement = require('../models/Measurement.model');
const { resolveId, isDuplicate } = require('../utils/offlineSync');
const { buildRecommendationPrompt } = require('../utils/aiPromptBuilder');
const db = require('../config/database');

const AI_TIMEOUT = parseInt(process.env.AI_TIMEOUT_MS) || 15000;
const RETRY_DELAYS = [1000, 3000, 9000];

async function callAI(systemPrompt, userPrompt, attempt = 0) {
  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.4,
      },
      {
        headers: { Authorization: `Bearer ${process.env.AI_API_KEY}` },
        timeout: AI_TIMEOUT,
      }
    );
    return JSON.parse(response.data.choices[0].message.content);
  } catch (err) {
    if (attempt < RETRY_DELAYS.length) {
      await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt]));
      return callAI(systemPrompt, userPrompt, attempt + 1);
    }
    throw new Error('AI service unavailable after retries');
  }
}

const PantryController = {
  // POST /children/:childId/pantry
  async createAndRecommend(req, res, next) {
    try {
      const { childId } = req.params;
      const child = req.child;

      const pantryId = resolveId(req.body.id);
      if (await isDuplicate(db, 'pantry_sessions', pantryId)) {
        const existing = await PantrySession.findLatest(childId, req.parentId);
        return res.status(200).json({ data: existing, duplicate: true });
      }

      const pantry = await PantrySession.create({
        id: pantryId,
        parent_id: req.parentId,
        child_id: childId,
        ingredient_names: req.body.ingredient_names,
      });

      const latestMeasurement = await Measurement.findLatest(childId, req.parentId);
      const ageMonths = latestMeasurement?.age_months ?? null;
      const nutritionalStatus = latestMeasurement?.nutritional_status ?? 'NORMAL';

      const { rows } = await db.query(
        'SELECT preferred_language FROM parents WHERE id = $1',
        [req.parentId]
      );
      const language = rows[0]?.preferred_language || 'en';

      const { systemPrompt, userPrompt } = buildRecommendationPrompt({
        ageMonths,
        nutritionalStatus,
        ingredientNames: req.body.ingredient_names,
        language,
      });

      const aiResult = await callAI(systemPrompt, userPrompt);

      const recommendation = await Recommendation.create({
        parent_id: req.parentId,
        child_id: childId,
        measurement_id: latestMeasurement?.id || null,
        pantry_session_id: pantry.id,
        ai_response_json: aiResult,
      });

      res.status(201).json({ data: recommendation });
    } catch (err) { next(err); }
  },

  // GET /children/:childId/pantry/last
  // Returns the most recent pantry session for pre-population (FR-042)
  async getLast(req, res, next) {
    try {
      const pantry = await PantrySession.findLatest(req.params.childId, req.parentId);
      if (!pantry) return res.json({ data: null });
      res.json({ data: pantry });
    } catch (err) { next(err); }
  },
};

module.exports = PantryController;
