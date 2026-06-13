import { useState, useEffect, useCallback } from 'react';
import SplitText from './SplitText';

const THINKING_PHRASES = [
  'Assessing your query...',
  'Thinking...',
  'Analyzing context...',
  'Formulating response...',
  'Processing information...',
  'Reasoning through this...',
  'Connecting the dots...',
  'Almost there...',
];

const CYCLE_INTERVAL_MS = 3000;

export default function ThinkingIndicator() {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % THINKING_PHRASES.length);
    }, CYCLE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, []);

  // Reset to first phrase on mount (new loading session)
  useEffect(() => {
    setPhraseIndex(0);
  }, []);

  const handleAnimationComplete = useCallback(() => {
    // Animation for current phrase finished — no-op, timer handles cycling
  }, []);

  return (
    <div className="thinking-indicator">
      <SplitText
        key={phraseIndex}
        text={THINKING_PHRASES[phraseIndex]}
        className="thinking-text"
        delay={30}
        duration={0.6}
        ease="power3.out"
        splitType="chars"
        from={{ opacity: 0, y: 20 }}
        to={{ opacity: 1, y: 0 }}
        threshold={0}
        rootMargin="0px"
        textAlign="left"
        tag="span"
        onLetterAnimationComplete={handleAnimationComplete}
      />
    </div>
  );
}
