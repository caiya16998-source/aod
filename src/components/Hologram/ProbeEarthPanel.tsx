import { useState } from 'react';
import { HoloModal } from './HoloModal';
import { StatusIndicator } from './StatusIndicator';

interface ProbeEarthPanelProps {
  open: boolean;
  onClose: () => void;
}

type LayerMode = 'crust' | 'network' | 'blindspot';

const LAYER_META: Record<LayerMode, { title: string; summary: string }> = {
  crust: {
    title: '地壳剖面结构（预留视图）',
    summary: '用于第三章《江底》展示探针所处地壳岩层深度与表层水体空间关系。正式剧情参数将在第三章实装阶段注入。',
  },
  network: {
    title: '根须信道网络（预留视图）',
    summary: '用于展示地下探针节点与水平延展根须信道的互联结构，以及向深空母舰回传观测数据的拓扑路径。',
  },
  blindspot: {
    title: '局部精度与盲区（预留视图）',
    summary: '用于演示方舟观测网络的能量守恒特征：提高局部感知精度时，其他区域分辨率相应下降，且存在尚未覆盖的盲区。',
  },
};

/**
 * 地下探针与地球数据面板（通用展示框架）：
 * 仅提供结构化剖面示意与层级切换交互，不填入未经核对的虚构剧情数值。
 */
export function ProbeEarthPanel({ open, onClose }: ProbeEarthPanelProps) {
  const [layer, setLayer] = useState<LayerMode>('crust');
  const activeMeta = LAYER_META[layer];

  return (
    <HoloModal
      open={open}
      title="地壳探针与地球观测框架"
      subtitle="CRUST PROBE FRAMEWORK · 预留于第三章《江底》"
      status="warning"
      statusLabel="通用框架 · 待第03阶段接入剧情数据"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* 左侧：地球地壳剖面精密矢量示意图 */}
        <div
          className="flex flex-col justify-between p-4 md:col-span-7"
          style={{
            backgroundColor: 'var(--ark-bg-obsidian)',
            border: '1px solid var(--ark-border-hairline)',
          }}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-tabular">
            <span style={{ color: 'var(--ark-accent-ice)' }}>EARTH CROSS-SECTION SCHEMATIC</span>
            <span style={{ color: 'var(--ark-text-muted)' }}>LAYER: {layer.toUpperCase()}</span>
          </div>

          <svg
            viewBox="0 0 360 220"
            className="my-3 h-48 w-full"
            role="img"
            aria-label="地球地壳剖面与地下探针结构示意框架"
          >
            {/* 深空背景与轨道参考弧 */}
            <rect x="0" y="0" width="360" height="220" fill="#06090F" />
            <path
              d="M 24 54 Q 180 12 336 54"
              fill="none"
              stroke="rgba(124,200,248,0.28)"
              strokeDasharray="3 4"
            />
            {/* 深空黑色十字架母舰方位标 */}
            <g transform="translate(180 26)">
              <line x1="0" y1="-9" x2="0" y2="9" stroke="#7CC8F8" strokeWidth="1.5" />
              <line x1="-7" y1="-2" x2="7" y2="-2" stroke="#7CC8F8" strokeWidth="1.5" />
            </g>

            {/* 地表弧线 */}
            <path
              d="M 16 112 Q 180 68 344 112"
              fill="none"
              stroke="rgba(236,239,244,0.45)"
              strokeWidth="1.2"
            />
            {/* 地壳岩层分界 */}
            <path
              d="M 24 146 Q 180 106 336 146"
              fill="none"
              stroke={layer === 'crust' ? '#7CC8F8' : 'rgba(155,167,184,0.22)'}
              strokeWidth={layer === 'crust' ? '1.6' : '1'}
            />
            {/* 深层岩石圈分界 */}
            <path
              d="M 40 184 Q 180 150 320 184"
              fill="none"
              stroke="rgba(155,167,184,0.18)"
              strokeWidth="1"
            />

            {/* 探针垂直节点与根须信道 */}
            {[95, 180, 265].map((x, idx) => (
              <g key={x}>
                <line
                  x1={x}
                  y1={idx === 1 ? 114 : 124}
                  x2={x}
                  y2={idx === 1 ? 152 : 162}
                  stroke={layer === 'blindspot' && idx === 2 ? '#647184' : '#7CC8F8'}
                  strokeWidth="2"
                />
                {layer === 'network' && idx < 2 && (
                  <path
                    d={`M ${x} ${idx === 1 ? 144 : 152} Q ${x + 42} 138 ${x + 85} ${idx === 0 ? 144 : 152}`}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                )}
              </g>
            ))}

            {/* 盲区标注框 */}
            {layer === 'blindspot' && (
              <g>
                <rect
                  x="236"
                  y="108"
                  width="64"
                  height="64"
                  fill="rgba(184,74,82,0.12)"
                  stroke="#B84A52"
                  strokeDasharray="3 3"
                />
                <text x="268" y="144" textAnchor="middle" fill="#F3C4C8" fontSize="9" fontFamily="monospace">
                  BLIND ZONE
                </text>
              </g>
            )}
          </svg>

          <div className="flex items-center justify-between text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
            <span>轨道中枢：母舰</span>
            <span>数据状态：待剧情注入</span>
          </div>
        </div>

        {/* 右侧：层级切换与结构说明 */}
        <div className="flex flex-col justify-between gap-4 md:col-span-5">
          <div className="space-y-2">
            {(
              [
                { id: 'crust', label: '01. 地壳剖面层' },
                { id: 'network', label: '02. 根须信道层' },
                { id: 'blindspot', label: '03. 盲区与分辨率' },
              ] as const
            ).map((item) => {
              const active = layer === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLayer(item.id)}
                  className="flex min-h-[40px] w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'var(--ark-panel-muted)',
                    border: `1px solid ${active ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)'}`,
                    color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                  }}
                >
                  <span>{item.label}</span>
                  <span className="font-mono-tabular text-[10px]">{active ? '当前' : '切换'}</span>
                </button>
              );
            })}
          </div>

          <div className="ark-panel p-4">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
              {activeMeta.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
              {activeMeta.summary}
            </p>
            <div className="mt-3 pt-2.5" style={{ borderTop: '1px solid var(--ark-border-hairline)' }}>
              <StatusIndicator status="unavailable" label="实时探针遥测未在当前阶段启用" compact />
            </div>
          </div>
        </div>
      </div>
    </HoloModal>
  );
}
