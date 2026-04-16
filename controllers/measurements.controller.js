const Measurement = require('../models/Measurement.model');
const Notification = require('../models/Notification.model');
const { calculateZScores, calcAgeMonths } = require('../utils/zscoreEngine');
const { detectGrowthFaltering } = require('../utils/growthFaltering');
const { resolveId, isDuplicate } = require('../utils/offlineSync');
const db = require('../config/database');

const MeasurementsController = {
  async list(req, res, next) {
    try {
      const rows = await Measurement.findAll(req.params.childId, req.parentId);
      res.json({ data: rows });
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      const { childId } = req.params;
      const child = req.child; // attached by isolateChild middleware

      const id = resolveId(req.body.id);

      // Idempotency check for offline sync
      if (await isDuplicate(db, 'measurements', id)) {
        const existing = await Measurement.findById(id, childId, req.parentId);
        return res.status(200).json({ data: existing, duplicate: true });
      }

      const { measurement_date, height_cm, weight_kg, muac_cm, parent_notes, synced } = req.body;
      const age_months = calcAgeMonths(child.date_of_birth, measurement_date);

      const { zscore_hfa, zscore_wfa, zscore_wfh, nutritional_status } = calculateZScores({
        ageMonths: age_months,
        gender: child.gender,
        heightCm: height_cm,
        weightKg: weight_kg,
      });

      const previous = await Measurement.findLatest(childId, req.parentId);
      const growth_faltering = detectGrowthFaltering(
        { zscore_hfa, zscore_wfa, zscore_wfh },
        previous
      );

      const measurement = await Measurement.create({
        id, child_id: childId, parent_id: req.parentId,
        measurement_date, age_months,
        height_cm, weight_kg, muac_cm,
        zscore_hfa, zscore_wfa, zscore_wfh,
        nutritional_status, growth_faltering,
        parent_notes, synced,
      });

      // Auto-create notifications for risk conditions
      if (nutritional_status === 'SAM') {
        await Notification.create({
          parent_id: req.parentId, child_id: childId,
          type: 'RISK_ALERT',
          message_en: `${child.given_name} has been classified as Severe Acute Malnutrition (SAM). Please seek medical attention immediately.`,
          message_rw: `${child.given_name} afite inzara ikabije (SAM). Baza muganga vuba.`,
        });
      } else if (nutritional_status === 'MAM') {
        await Notification.create({
          parent_id: req.parentId, child_id: childId,
          type: 'RISK_ALERT',
          message_en: `${child.given_name} has been classified as Moderate Acute Malnutrition (MAM). Consider dietary improvements.`,
          message_rw: `${child.given_name} afite inzara hagati (MAM). Reba uburyo bwo kunoza indyo.`,
        });
      }

      if (growth_faltering) {
        await Notification.create({
          parent_id: req.parentId, child_id: childId,
          type: 'GROWTH_CONCERN',
          message_en: `Growth faltering detected for ${child.given_name}. Z-score declined by more than 0.5 SD.`,
          message_rw: `Ibibazo byo gukura byagaragaye kuri ${child.given_name}.`,
        });
      }

      res.status(201).json({ data: measurement });
    } catch (err) { next(err); }
  },

  async get(req, res, next) {
    try {
      const m = await Measurement.findById(req.params.measurementId, req.params.childId, req.parentId);
      if (!m) return res.status(404).json({ error: 'Measurement not found' });
      res.json({ data: m });
    } catch (err) { next(err); }
  },

  async delete(req, res, next) {
    try {
      const result = await Measurement.delete(req.params.measurementId, req.params.childId, req.parentId);
      if (!result) return res.status(404).json({ error: 'Measurement not found' });
      res.json({ message: 'Measurement deleted' });
    } catch (err) { next(err); }
  },
};

module.exports = MeasurementsController;
