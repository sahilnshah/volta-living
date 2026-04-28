'use client';

import { useState, useMemo, useCallback } from 'react';
import { MatrixCell } from './MatrixCell';
import { CellDrilldown } from './CellDrilldown';
import type { WhiteSpaceCell, PriceTier, StyleTag } from '@/lib/types';
import { PRICE_TIERS, STYLE_TAGS, PRICE_TIER_RANGES } from '@/lib/types';

interface WhiteSpaceMatrixProps {
  data: WhiteSpaceCell[];
  platform?: string;
  categoryL2?: string;
}

interface DrilldownState {
  styleTag: StyleTag;
  priceTier: PriceTier;
}

export function WhiteSpaceMatrix({ data, platform, categoryL2 }: WhiteSpaceMatrixProps) {
  const [drilldown, setDrilldown] = useState<DrilldownState | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, WhiteSpaceCell>();
    for (const cell of data) {
      map.set(`${cell.style_tag}|${cell.price_tier}`, cell);
    }
    return map;
  }, [data]);

  const getCell = useCallback(
    (styleTag: StyleTag, priceTier: PriceTier): WhiteSpaceCell => {
      const existing = cellMap.get(`${styleTag}|${priceTier}`);
      if (existing) return existing;
      return {
        style_tag: styleTag,
        price_tier: priceTier,
        product_count: 0,
        white_space_score: 'opportunity',
      };
    },
    [cellMap]
  );

  const handleCellClick = useCallback((styleTag: StyleTag, priceTier: PriceTier) => {
    setDrilldown({ styleTag, priceTier });
  }, []);

  const handleClose = useCallback(() => {
    setDrilldown(null);
  }, []);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <th className="p-2 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider min-w-[180px]">
                Style
              </th>
              {PRICE_TIERS.map((tier) => (
                <th
                  key={tier}
                  className="p-2 text-center text-xs font-medium text-[#6e6e73] uppercase tracking-wider w-28"
                >
                  <div>{tier}</div>
                  <div className="text-[10px] font-normal normal-case opacity-70">
                    {PRICE_TIER_RANGES[tier]}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {STYLE_TAGS.map((styleTag) => (
              <tr key={styleTag}>
                <td className="p-2 text-sm text-[#6e6e73] whitespace-nowrap">
                  {styleTag}
                </td>
                {PRICE_TIERS.map((priceTier) => {
                  const cell = getCell(styleTag, priceTier);
                  return (
                    <td key={priceTier} className="p-2">
                      <MatrixCell
                        count={cell.product_count}
                        score={cell.white_space_score}
                        styleTag={styleTag}
                        priceTier={priceTier}
                        onClick={handleCellClick}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-6 mt-6 pt-4 border-t border-[#d2d2d7]">
        <span className="text-xs text-[#6e6e73]">Legend:</span>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-100 border border-red-200" />
          <span className="text-xs text-[#6e6e73]">Opportunity (0-2)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-amber-100 border border-amber-200" />
          <span className="text-xs text-[#6e6e73]">Thin (3-5)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-100 border border-green-200" />
          <span className="text-xs text-[#6e6e73]">Crowded (6+)</span>
        </div>
      </div>

      {drilldown && (
        <CellDrilldown
          styleTag={drilldown.styleTag}
          priceTier={drilldown.priceTier}
          platform={platform}
          categoryL2={categoryL2}
          onClose={handleClose}
        />
      )}
    </div>
  );
}
