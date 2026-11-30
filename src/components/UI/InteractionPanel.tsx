// src/components/UI/InteractionPanel.tsx
// Modal panel shown when the player interacts with an in-world object.

import React, { useEffect } from 'react';
import { X, Scroll, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';
import styles from './InteractionPanel.module.css';
import type { InteractionPayload } from '../../game/scenes/MainScene';
import type { AIServiceError, GameMasterDecision } from '../../types';

interface InteractionPanelProps {
  payload: InteractionPayload;
  aiLoading?: boolean;
  aiDecision?: GameMasterDecision | null;
  aiError?: AIServiceError | null;
  onClose: () => void;
}

const InteractionPanel: React.FC<InteractionPanelProps> = ({
  payload,
  aiLoading = false,
  aiDecision = null,
  aiError = null,
  onClose,
}) => {
  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <Scroll size={16} className={styles.headerIcon} />
            <div>
              <div className={styles.objectType}>{payload.type.toUpperCase()} — DISCOVERY</div>
              <h2 className={styles.objectName}>{payload.name}</h2>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Divider */}
        <div className={styles.riftLine} />

        {/* Description */}
        <div className={styles.description}>
          <p>{payload.description}</p>
        </div>

        {/* AI Game Master Response */}
        {(aiLoading || aiDecision || aiError) && (
          <div className={styles.aiBlock}>
            <div className={styles.aiHeader}>
              <div className={styles.aiHeaderLeft}>
                <Sparkles size={13} className={styles.aiIcon} />
                <span>CLOUD AI GAME MASTER</span>
              </div>
              {aiDecision && (
                <div className={styles.aiBadges}>
                  <span className={styles.aiBadge}>{aiDecision.mood.toUpperCase()}</span>
                  <span
                    className={`${styles.aiBadge} ${
                      aiDecision.threatLevel === 'crimson' || aiDecision.threatLevel === 'high'
                        ? styles.aiBadgeDanger
                        : ''
                    }`}
                  >
                    THREAT: {aiDecision.threatLevel.toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            {aiLoading && (
              <div className={styles.aiLoading}>
                <Loader2 size={16} className={styles.spinner} />
                <span>Channeling Gemini Game Master...</span>
              </div>
            )}

            {!aiLoading && aiError && (
              <div className={styles.aiError}>
                <div className={styles.aiErrorTitle}>
                  AI Response Error ({aiError.code})
                </div>
                <p className={styles.aiErrorMessage}>{aiError.message}</p>
                {aiError.details && (
                  <pre className={styles.aiErrorDetails}>{aiError.details}</pre>
                )}
              </div>
            )}

            {!aiLoading && aiDecision && (
              <div className={styles.aiContent}>
                <h3 className={styles.aiTitle}>{aiDecision.title}</h3>
                <p className={styles.aiNarrative}>{aiDecision.narrative}</p>

                <div className={styles.aiMetaGrid}>
                  <div className={styles.aiMetaItem}>
                    <span className={styles.aiMetaLabel}>WORLD EVENT</span>
                    <span className={styles.aiMetaValue}>{aiDecision.worldEvent}</span>
                  </div>
                  <div className={styles.aiMetaItem}>
                    <span className={styles.aiMetaLabel}>OBJECTIVE UPDATE</span>
                    <span className={styles.aiMetaValue}>{aiDecision.objectiveUpdate}</span>
                  </div>
                  <div className={styles.aiMetaItem}>
                    <span className={styles.aiMetaLabel}>RECOMMENDED ACTION</span>
                    <span className={styles.aiMetaValue}>{aiDecision.recommendedAction}</span>
                  </div>
                  {aiDecision.npcDialogue && (
                    <div className={styles.aiMetaItem}>
                      <span className={styles.aiMetaLabel}>WHISPERED VOICE</span>
                      <span className={styles.aiMetaValue}>"{aiDecision.npcDialogue}"</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Lore block (static background) */}
        <div className={styles.loreBlock}>
          <div className={styles.loreHeader}>
            <AlertTriangle size={12} className={styles.loreIcon} />
            ARCHIVED RECORD
          </div>
          <pre className={styles.loreText}>{payload.lore}</pre>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <span className={styles.footerNote}>[ESC] or click outside to close</span>
          <button className={styles.examineBtn} onClick={onClose}>
            Continue Hunt
          </button>
        </div>
      </div>
    </div>
  );
};

export default InteractionPanel;
