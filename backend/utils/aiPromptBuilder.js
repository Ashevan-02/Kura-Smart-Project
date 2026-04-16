function buildRecommendationPrompt({ ageMonths, nutritionalStatus, ingredientNames, language = 'en' }) {
  const systemPrompt = `You are a pediatric nutrition assistant.
Respond ONLY with a valid JSON object matching this schema:
{
  "recipes": [
    {
      "name": "string",
      "ingredients": ["string"],
      "instructions": "string",
      "nutritional_benefit": "string",
      "preparation_time_minutes": number
    }
  ],
  "general_advice": "string",
  "warning": "string or null"
}
Provide 3-5 age-appropriate recipes using only the listed ingredients.
Language: ${language === 'rw' ? 'Kinyarwanda' : 'English'}.`;

  const statusDescriptions = {
    NORMAL: 'normal nutritional status',
    MAM: 'moderate acute malnutrition (MAM)',
    SAM: 'severe acute malnutrition (SAM) - prioritize energy-dense foods',
  };

  const userPrompt = `Child profile:
- Age: ${ageMonths} months
- Nutritional status: ${statusDescriptions[nutritionalStatus] || nutritionalStatus}
- Available ingredients: ${ingredientNames.join(', ')}

Suggest appropriate recipes and nutritional advice.`;

  return { systemPrompt, userPrompt };
}

module.exports = { buildRecommendationPrompt };
