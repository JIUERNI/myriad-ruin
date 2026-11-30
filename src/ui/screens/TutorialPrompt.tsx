import React from 'react';
import { t } from '../../i18n';
import { Button, PaperScrollModal, Seal } from '../components';

/**
 * 开局询问：要不要新手指引。
 * 用「本能」的口吻问，而不是系统弹窗。
 */
export const TutorialPrompt: React.FC<{
  onIntent: (intent: { type: 'tutorial_prompt_accept' } | { type: 'tutorial_prompt_skip' }) => void;
}> = ({ onIntent }) => (
  <div className="fs-tut-prompt" role="dialog" aria-modal="true">
    <PaperScrollModal
      width={560}
      kicker={t('序章 · 校准')}
      title={t('要不要我教你')}
      headerRight={<Seal text="引" size="xs" variant="cinnabar" seed="tutorial-prompt" />}
      footer={
        <>
          <Button variant="text" onClick={() => onIntent({ type: 'tutorial_prompt_skip' })}>
            {t('我自己来')}
          </Button>
          <Button onClick={() => onIntent({ type: 'tutorial_prompt_accept' })}>
            {t('让他教')}
          </Button>
        </>
      }
    >
      <p className="fs-tut-voice">
        <span className="fs-tut-voice__tag">{t('本能')}</span>
        {t('你没有手，得借他的。')}
      </p>
      <p className="fs-tut-prompt__body">
        {t('十步，两分钟。先教你认这一屏，再教你落下第一张牌。学不会也没关系——跳过之后，我会在暂停菜单里等你。')}
      </p>
    </PaperScrollModal>
  </div>
);

TutorialPrompt.displayName = 'TutorialPrompt';
