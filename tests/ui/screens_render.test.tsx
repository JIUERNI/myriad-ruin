import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { ItemsScreen } from '../../src/ui/screens/ItemsScreen';
import { SaveLoadScreen } from '../../src/ui/screens/SaveLoadScreen';
import { OpeningVnScreen } from '../../src/ui/screens/OpeningVnScreen';
import { EndingScreen } from '../../src/ui/screens/EndingScreen';

const noop = () => undefined;

describe('新页面 · 静态渲染', () => {
  it('设置页渲染出音乐/音效/语言与返回', () => {
    const html = renderToStaticMarkup(
      <SettingsScreen
        view={{ locale: 'zh', musicVolume: 0.5, sfxVolume: 0.7 }}
        onIntent={noop}
      />,
    );
    expect(html).toContain('设置');
    expect(html).toContain('音乐');
    expect(html).toContain('音效');
    expect(html).toContain('返回');
  });

  it('道具页空态与列表态', () => {
    const empty = renderToStaticMarkup(<ItemsScreen items={[]} onIntent={noop} />);
    expect(empty).toContain('手里还没有可用的道具。');

    const filled = renderToStaticMarkup(
      <ItemsScreen
        items={[{ instanceId: 'i1', title: '债契', description: '旧东西', effectText: '线索 +1' }]}
        onIntent={noop}
      />,
    );
    expect(filled).toContain('债契');
    expect(filled).toContain('使用');
  });

  it('存读档三槽：空槽禁用读', () => {
    const html = renderToStaticMarkup(
      <SaveLoadScreen
        slots={[
          { slot: 1, savedAt: '2026-11-29T10:00:00.000Z', month: 3, factionName: 'yiti' },
          null,
          null,
        ]}
        onIntent={noop}
      />,
    );
    expect(html).toContain('存档');
    expect(html).toContain('读档');
    expect(html).toContain('空');
    expect(html).toContain('disabled');
  });

  it('序章页渲染正文与「点击继续」', () => {
    const html = renderToStaticMarkup(
      <OpeningVnScreen
        view={{ lines: ['你在一个很远的地方醒来。'], page: 0, totalPages: 1 }}
        onIntent={noop}
      />,
    );
    expect(html).toContain('你在一个很远的地方醒来。');
    expect(html).toContain('点击继续');
  });

  it('结局页渲染结局/标题/正文', () => {
    const html = renderToStaticMarkup(
      <EndingScreen
        view={{
          month: 9,
          category: 'defeat',
          title: '被抹除',
          outcomeName: 'erased',
          body: ['世界意志把你清了。'],
        }}
        onIntent={noop}
      />,
    );
    expect(html).toContain('结局');
    expect(html).toContain('被抹除');
    expect(html).toContain('世界意志把你清了。');
  });
});
