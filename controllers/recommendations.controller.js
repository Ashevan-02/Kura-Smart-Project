const Recommendation = require('../models/Recommendation.model');

const RecommendationsController = {
  async list(req, res, next) {
    try {
      const rows = await Recommendation.findAll(req.params.childId, req.parentId);
      res.json({ data: rows });
    } catch (err) { next(err); }
  },

  async get(req, res, next) {
    try {
      const r = await Recommendation.findById(req.params.recommendationId, req.params.childId, req.parentId);
      if (!r) return res.status(404).json({ error: 'Recommendation not found' });
      res.json({ data: r });
    } catch (err) { next(err); }
  },

  async toggleSave(req, res, next) {
    try {
      const r = await Recommendation.toggleSave(req.params.recommendationId, req.params.childId, req.parentId);
      if (!r) return res.status(404).json({ error: 'Recommendation not found' });
      res.json({ data: r });
    } catch (err) { next(err); }
  },
};

module.exports = RecommendationsController;
