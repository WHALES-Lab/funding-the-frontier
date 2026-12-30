import { FunctionComponent as FC } from 'react';
import { DownCircleOutlined } from '@ant-design/icons';
import glyphLegend from '../../../../assets/glyph-legend.png'; // Fig. 8c of the paper
import './index.scss';

/** Bottom right corner of the main view: the axes of a grant node. Opens on hover or keyboard focus. */
const GlyphLegend: FC = () => (
  <div className="glyph-legend" tabIndex={0} aria-label="Glyph legend">
    <div className="glyph-legend-title">Glyph Legend <DownCircleOutlined /></div>
    <div className="glyph-legend-panel">
      <img
        src={glyphLegend}
        width={480}
        alt="Impact type axes of a grant node, clockwise from the top. Direct outcome (inner ring): paper, hit paper, disruptive paper, patent, clinical trial. Broader impact (outer ring): patent, clinical trial, policy, newsfeed."
      />
    </div>
  </div>
);

export default GlyphLegend;
