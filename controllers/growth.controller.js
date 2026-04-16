const db = require('../config/database');

const GrowthController = {
  // GET /children/:childId/growth-summary
  // Returns formatted chart data: measurements + WHO reference lines (FR-031 to FR-036)
  async getSummary(req, res, next) {
    try {
      const { childId } = req.params;

      const { rows: measurements } = await db.query(
        `SELECT
           measurement_date,
           age_months,
           height_cm,
           weight_kg,
           muac_cm,
           zscore_hfa,
           zscore_wfa,
           zscore_wfh,
           nutritional_status,
           growth_faltering
         FROM measurements
         WHERE child_id = $1 AND parent_id = $2
         ORDER BY measurement_date ASC`,
        [childId, req.parentId]
      );

      if (!measurements.length) {
        return res.json({ data: { measurements: [], who_reference: whoReference() } });
      }

      // Format data points for each chart type
      const weightForAge = measurements
        .filter(m => m.weight_kg && m.age_months != null)
        .map(m => ({ x: m.age_months, y: parseFloat(m.weight_kg), date: m.measurement_date, status: m.nutritional_status }));

      const heightForAge = measurements
        .filter(m => m.height_cm && m.age_months != null)
        .map(m => ({ x: m.age_months, y: parseFloat(m.height_cm), date: m.measurement_date, status: m.nutritional_status }));

      const weightForHeight = measurements
        .filter(m => m.weight_kg && m.height_cm)
        .map(m => ({ x: parseFloat(m.height_cm), y: parseFloat(m.weight_kg), date: m.measurement_date, status: m.nutritional_status }));

      const latest = measurements[measurements.length - 1];

      res.json({
        data: {
          latest_status: latest.nutritional_status,
          latest_measurement_date: latest.measurement_date,
          growth_faltering: latest.growth_faltering,
          charts: {
            weight_for_age: weightForAge,
            height_for_age: heightForAge,
            weight_for_height: weightForHeight,
          },
          who_reference: whoReference(),
        },
      });
    } catch (err) { next(err); }
  },
};

// WHO reference median and SD lines for chart overlay (FR-032, FR-033)
// Values are representative points for the 0-60 month range
function whoReference() {
  return {
    weight_for_age: {
      boys: {
        median: [
          { x: 0, y: 3.3 }, { x: 6, y: 7.9 }, { x: 12, y: 9.6 },
          { x: 24, y: 12.2 }, { x: 36, y: 14.3 }, { x: 48, y: 16.4 }, { x: 60, y: 18.3 },
        ],
        minus2sd: [
          { x: 0, y: 2.5 }, { x: 6, y: 5.7 }, { x: 12, y: 7.1 },
          { x: 24, y: 9.2 }, { x: 36, y: 11.0 }, { x: 48, y: 12.7 }, { x: 60, y: 14.2 },
        ],
        minus3sd: [
          { x: 0, y: 2.1 }, { x: 6, y: 4.8 }, { x: 12, y: 6.1 },
          { x: 24, y: 7.8 }, { x: 36, y: 9.4 }, { x: 48, y: 10.9 }, { x: 60, y: 12.2 },
        ],
      },
      girls: {
        median: [
          { x: 0, y: 3.2 }, { x: 6, y: 7.3 }, { x: 12, y: 8.9 },
          { x: 24, y: 11.5 }, { x: 36, y: 13.9 }, { x: 48, y: 16.1 }, { x: 60, y: 18.2 },
        ],
        minus2sd: [
          { x: 0, y: 2.4 }, { x: 6, y: 5.3 }, { x: 12, y: 6.6 },
          { x: 24, y: 8.7 }, { x: 36, y: 10.6 }, { x: 48, y: 12.3 }, { x: 60, y: 13.9 },
        ],
        minus3sd: [
          { x: 0, y: 2.0 }, { x: 6, y: 4.4 }, { x: 12, y: 5.6 },
          { x: 24, y: 7.4 }, { x: 36, y: 9.1 }, { x: 48, y: 10.6 }, { x: 60, y: 12.0 },
        ],
      },
    },
    height_for_age: {
      boys: {
        median: [
          { x: 0, y: 49.9 }, { x: 6, y: 67.6 }, { x: 12, y: 75.7 },
          { x: 24, y: 87.8 }, { x: 36, y: 96.1 }, { x: 48, y: 103.3 }, { x: 60, y: 109.4 },
        ],
        minus2sd: [
          { x: 0, y: 46.1 }, { x: 6, y: 63.3 }, { x: 12, y: 71.0 },
          { x: 24, y: 82.5 }, { x: 36, y: 90.4 }, { x: 48, y: 97.4 }, { x: 60, y: 103.2 },
        ],
        minus3sd: [
          { x: 0, y: 44.2 }, { x: 6, y: 61.2 }, { x: 12, y: 68.6 },
          { x: 24, y: 79.9 }, { x: 36, y: 87.5 }, { x: 48, y: 94.4 }, { x: 60, y: 100.1 },
        ],
      },
      girls: {
        median: [
          { x: 0, y: 49.1 }, { x: 6, y: 65.7 }, { x: 12, y: 74.0 },
          { x: 24, y: 86.4 }, { x: 36, y: 95.1 }, { x: 48, y: 102.7 }, { x: 60, y: 109.4 },
        ],
        minus2sd: [
          { x: 0, y: 45.4 }, { x: 6, y: 61.5 }, { x: 12, y: 69.2 },
          { x: 24, y: 81.0 }, { x: 36, y: 89.4 }, { x: 48, y: 96.7 }, { x: 60, y: 103.2 },
        ],
        minus3sd: [
          { x: 0, y: 43.6 }, { x: 6, y: 59.4 }, { x: 12, y: 66.8 },
          { x: 24, y: 78.4 }, { x: 36, y: 86.6 }, { x: 48, y: 93.8 }, { x: 60, y: 100.1 },
        ],
      },
    },
  };
}

module.exports = GrowthController;
