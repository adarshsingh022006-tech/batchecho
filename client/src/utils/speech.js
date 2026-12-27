const LANG_CODES = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, lang = 'en') {
  if (!isSpeechSupported() || !text) return false;
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const targetLang = LANG_CODES[lang] || 'en-IN';
  utterance.lang = targetLang;
  utterance.rate = 0.96;
  utterance.pitch = 1;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  if (preferred) {
    utterance.voice = preferred;
  }

  window.speechSynthesis.speak(utterance);
  return true;
}

export function buildVerificationAnnouncement(result, lang = 'en', t) {
  if (!result) return '';
  const batch = result.input?.batchNumber || '';
  if (result.outcome === 'MATCH') {
    const med = result.exactMatches?.[0]?.record?.medicineName || '';
    return t('voiceMatch', { batch, medicine: med });
  }
  if (result.outcome === 'NEAR_MATCH') {
    const nearBatch = result.nearMatches?.[0]?.record?.batchNumber || '';
    return t('voiceNearMatch', { batch, nearBatch });
  }
  return t('voiceNotListed', { batch });
}
