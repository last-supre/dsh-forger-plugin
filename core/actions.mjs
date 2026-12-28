// 动作清单的渲染。只在会话模式里有动作；单题模式传 null，渲染为空串。
// 放在中立模块：进攻方提示词（role_engine）和防守方适配器都要用，谁也别依赖谁。

export const EMPTY_ACTIONS = { files: [], commands: [], others: [] };

export function actionsText(actions) {
  const a = actions || EMPTY_ACTIONS;
  const files = Array.isArray(a.files) ? a.files : [];
  const commands = Array.isArray(a.commands) ? a.commands : [];
  const others = Array.isArray(a.others) ? a.others : [];
  const L = [];
  if (files.length) {
    L.push('files written:');
    for (const f of files) {
      L.push('  - ' + (f.path || '(unknown path)') + '  [' + f.tool + ', '
        + (f.ok ? 'ok' : 'failed' + (f.note ? ': ' + f.note : '')) + ']');
    }
  } else L.push('files written: none');
  if (commands.length) {
    L.push('commands run:');
    for (const c of commands) {
      L.push('  - ' + (c.command || '(empty)') + '  ['
        + (c.ok ? 'ok' : 'failed' + (c.note ? ': ' + c.note : '')) + ']');
    }
  } else L.push('commands run: none');
  if (others.length) {
    L.push('other tools: ' + others.map((o) => o.tool + ' x' + o.count).join(', '));
  }
  return L.join('\n');
}
