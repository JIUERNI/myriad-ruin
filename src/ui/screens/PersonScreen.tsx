import React, { useMemo, useState } from 'react';
import { t } from '../../i18n';
import { PersonPortrait } from '../components';
import type { PersonDetailViewDTO, PersonPathDTO, ScreenProps } from './types';

function splitIdentity(identity: string): { org: string; tag: string } {
  const idx = identity.indexOf('·');
  if (idx < 0) return { org: '', tag: identity };
  return { org: identity.slice(0, idx).trim(), tag: identity.slice(idx + 1).trim() };
}

function shortRole(role: string): string {
  const afterDot = role.includes('·') ? role.split('·').slice(-1)[0]!.trim() : role.trim();
  const head = afterDot.split(/[，。；]/)[0]!.trim();
  return head.length > 12 ? `${head.slice(0, 12)}…` : head;
}

function stateLabel(path: PersonPathDTO): string {
  if (path.state === 'done') return t('已完成');
  if (path.state === 'ready') return t('可推进');
  return t('未解锁');
}

function paragraphsOf(text: string): string[] {
  return text
    .split(/(?<=。)|(?<=！)|(?<=？)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * PersonScreen（人物录）：
 * 左：九人名册；右：人物详情 + 三条支线各自进度。
 * 点「读本折」打开支线正文浮层（正文 + 推进 / 换路 / 返回）。
 */
export const PersonScreen: React.FC<ScreenProps<PersonDetailViewDTO>> = ({ view, onIntent }) => {
  const { org, tag } = splitIdentity(view.identity);
  const defaultPath = view.pathIndex >= 0 ? view.pathIndex : 0;
  const [selectedPath, setSelectedPath] = useState(defaultPath);
  const [stageOpen, setStageOpen] = useState(false);

  const activePath = useMemo(
    () => view.paths.find((p) => p.index === selectedPath) ?? view.paths[0],
    [view.paths, selectedPath],
  );
  const activeDone = activePath?.done ?? 0;
  const stageText = activePath?.steps[Math.min(activeDone, Math.max(activePath.steps.length - 1, 0))]?.text ?? '';
  const paragraphs = useMemo(() => paragraphsOf(stageText), [stageText]);

  return (
    <div className="fs-person-ledger">
      {/* 左：名册 */}
      <aside className="fs-person-ledger__list" aria-label={t('人物')}>
        <ul>
          {view.roster.length === 0 ? (
            <li className="fs-person-empty">{t('还没拿到任何人物卡——先靠线索让势力现形，再打听人。')}</li>
          ) : null}
          {view.roster.map((p) => {
            const active = p.id === view.personId;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`fs-person-entry${active ? ' is-active' : ''}`}
                  onClick={() =>
                    onIntent({ type: 'open_person', factionId: view.factionId, personId: p.id })
                  }
                >
                  <span className="fs-person-entry__thumb">
                    <PersonPortrait
                      cardId={p.portraitCardId}
                      faction={p.factionId}
                      variant="thumb"
                      width={96}
                      height={112}
                      className="fs-person-entry__portrait"
                    />
                  </span>
                  <span className="fs-person-entry__text">
                    <span className="fs-person-entry__name">{p.name}</span>
                    <span className="fs-person-entry__role">{shortRole(p.role)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* 右：人物详情 */}
      <section className="fs-person-ledger__detail" aria-label={view.name}>
        <div className="fs-person-detail__head">
          <div className="fs-person-detail__id">
            <h1 className="fs-person-detail__name">{view.name}</h1>
            <p className="fs-person-detail__role">{tag}</p>
          </div>

          <div className="fs-person-detail__portrait">
            <PersonPortrait
              cardId={view.portraitCardId}
              faction={view.factionId}
              variant="portrait"
              width={300}
              height={360}
              className="fs-person-detail__image"
            />
          </div>

          <div className="fs-person-detail__bio">
            <p>{org}</p>
            <span className="fs-person-detail__rule" aria-hidden="true" />
            <p className="fs-person-detail__demand">
              {t('诉求')} · {view.demand}
            </p>
          </div>
        </div>

        <ul className="fs-person-detail__quests">
          {view.paths.map((path) => (
            <li
              key={path.index}
              className={`fs-quest fs-quest--${path.state}${path.index === selectedPath ? ' is-selected' : ''}`}
            >
              <button
                type="button"
                className="fs-quest__pick"
                onClick={() => setSelectedPath(path.index)}
                aria-pressed={path.index === selectedPath}
              >
                <span className="fs-quest__name">{path.name}</span>
                <span className="fs-quest__sub">
                  {view.assigned ? path.subtitle : t('派驻后可读本子')}
                </span>
              </button>
              <div className="fs-quest__checks" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`fs-quest__check${i < path.done ? ' is-done' : ''}`}>
                    {i < path.done ? '✓' : ''}
                  </span>
                ))}
              </div>
              <span className="fs-quest__state">{stateLabel(path)}</span>
            </li>
          ))}
        </ul>

        <footer className="fs-person-detail__foot">
          <span className="fs-person-detail__count">{t('本月已推进 %d 次', view.stage)}</span>
          <div className="fs-person-detail__actions">
            <button
              type="button"
              className="fs-person-detail__primary"
              disabled={
                view.assigned ? !view.canAdvance || activeDone >= 3 : !view.assignableCardInstanceId
              }
              onClick={() => {
                if (view.assigned) {
                  onIntent({
                    type: 'advance_person_quest',
                    factionId: view.factionId,
                    personId: view.personId,
                    pathIndex: selectedPath,
                  });
                  return;
                }
                if (view.assignableCardInstanceId) {
                  onIntent({
                    type: 'assign_person_to_faction',
                    factionId: view.factionId,
                    personId: view.assignableCardInstanceId,
                  });
                }
              }}
            >
              {view.assigned
                ? t('推进支线')
                : view.assignableCardInstanceId
                  ? t('派驻入势力')
                  : t('需先拿到人物卡')}
            </button>
            <button
              type="button"
              className="fs-person-detail__back"
              disabled={!view.assigned}
              title={view.assigned ? undefined : t('需先派驻该人物，才能读到他的本子')}
              onClick={() => view.assigned && setStageOpen(true)}
            >
              {view.assigned ? t('读本折') : t('需先派驻')}
            </button>
            <button
              type="button"
              className="fs-person-detail__back"
              onClick={() => onIntent({ type: 'close_person' })}
            >
              {t('回到势力')}
            </button>
          </div>
          <span className="fs-person-detail__seal" aria-hidden="true">
            {view.sealChar}
          </span>
        </footer>
      </section>

      {/* 支线正文浮层 */}
      {stageOpen && activePath ? (
        <div className="fs-quest-overlay" role="dialog" aria-modal="true">
          <div className="fs-quest-overlay__scene">
            <PersonPortrait
              cardId={view.portraitCardId}
              faction={view.factionId}
              width={520}
              height={680}
              className="fs-quest-overlay__portrait"
            />
            <span className="fs-quest-overlay__kicker">
              {t('人物支线')} · {view.name}
            </span>
          </div>

          <div className="fs-quest-overlay__paper">
            <header className="fs-quest-overlay__head">
              <span>{activeDone >= 3 ? t('已结') : t('第 %d 折', activeDone + 1)}</span>
              <span>{activeDone >= 3 ? t('已完成') : t('进行中')}</span>
            </header>
            <h2 className="fs-quest-overlay__title">{activePath.name}</h2>
            <div className="fs-quest-overlay__body">
              {paragraphs.length > 0 ? (
                paragraphs.map((p, i) => <p key={i}>{p}</p>)
              ) : (
                <p>{t('这一折还没有正文。')}</p>
              )}
            </div>
            <ul className="fs-quest-overlay__options">
              <li>
                <button
                  type="button"
                  className="fs-quest-choice is-primary"
                  disabled={!view.assigned || activeDone >= 3}
                  onClick={() =>
                    onIntent({
                      type: 'advance_person_quest',
                      factionId: view.factionId,
                      personId: view.personId,
                      pathIndex: selectedPath,
                    })
                  }
                >
                  <span className="fs-quest-choice__box" />
                  <span>{t('推进本折')}</span>
                  <span className="fs-quest-choice__req">{view.assigned ? view.advanceCost : t('需先派驻')}</span>
                </button>
              </li>
              {view.paths.length > 1 ? (
                <li>
                  <button
                    type="button"
                    className="fs-quest-choice"
                    onClick={() => setSelectedPath((prev) => (prev + 1) % view.paths.length)}
                  >
                    <span className="fs-quest-choice__box" />
                    <span>{t('换一条路')}</span>
                    <span className="fs-quest-choice__req">{selectedPath + 1} / {view.paths.length}</span>
                  </button>
                </li>
              ) : null}
              <li>
                <button type="button" className="fs-quest-choice" onClick={() => setStageOpen(false)}>
                  <span className="fs-quest-choice__box" />
                  <span>{t('合上卷宗')}</span>
                  <span className="fs-quest-choice__req">{view.name}</span>
                </button>
              </li>
            </ul>
            <footer className="fs-quest-overlay__foot">
              <span>{t('选择后将进入下一折')}</span>
              <span className="fs-person-detail__seal" aria-hidden="true">
                {view.sealChar}
              </span>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
};

PersonScreen.displayName = 'PersonScreen';
