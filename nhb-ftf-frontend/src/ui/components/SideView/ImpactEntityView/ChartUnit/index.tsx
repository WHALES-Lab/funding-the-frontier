import React, { FunctionComponent as FC } from 'react';

import './index.scss';

interface ChartUnitProps {
    title: string;
    isTemporalVisible: boolean;
    toggleTemporalView: () => void;
    chart: React.ReactNode;
}

const ChartUnit: FC<ChartUnitProps> = (props) => {
    const { title, isTemporalVisible, chart } = props;

    return (
      <div className="chart-part">
        <div className="title-switch-part">
          <div className="title">{title}</div>
        </div>
        <div>
          {isTemporalVisible ? (
            <div className="temporal-view" style={{ height: '80px', width: '100%' }}>
              {/* Temporal view */}
              This is the Temporal View.
            </div>
                ) : (
                  // Height comes from the chart itself, so the next chart's title starts --chart-gap below it
                  <div className="barchart-view" style={{ width: '100%' }}>
                    {/* Barchart view */}
                    {chart}
                  </div>
                )}
        </div>
      </div>
    );
};

export default ChartUnit;
