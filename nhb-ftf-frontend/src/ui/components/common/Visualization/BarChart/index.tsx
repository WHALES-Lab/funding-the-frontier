import React, { FunctionComponent as FC, useState } from 'react';
import { GrantViewTypes, TooltipTypes } from '../../../../../types/data';
import { themeColor } from '../../../../../types/style.global';
import { usR1Universities } from '../../../../../types/data.global';
import './index.scss';

import SideViewTooltipComponent from '../../SideViewTooltipComponent';

var numeral = require('numeral');

interface BarChartProps {
  chartTitle: string;
  data: GrantViewTypes.BarChartDataUnit[];
  width: number;
  height: number;
  heightWithLabel: number;
}

const BarChart: FC<BarChartProps> = (props) => {

    const { chartTitle, data, width, height, heightWithLabel } = props;

    // State variables
    const [, setShowTooltip] = useState<boolean>(false);
    const [tooltipOpacity, setTooltipOpacity] = useState<number>(0);
    const [tooltipPosition, setTooltipPosition] = useState<TooltipTypes.TooltipPosition>({
        left: 0,
        top: 0,
    });
    const [tooltipData, setTooltipData] = useState<TooltipTypes.TooltipDataUnit[]>([{ ' ': 0 }]);

    // Event handlers
    const handleBarChartMouseEnter = (event: React.MouseEvent<HTMLDivElement>) => {
        const idString = event.currentTarget.id;
        const [label, value] = idString.split('|');
        // The expression in square brackets computes the property name
        if (chartTitle === 'Funder | subinstitution') {
            setTooltipData([{ [label]: '$ ' + numeral(value).format('0,0') }]);
        }
        else if (chartTitle === 'University' || chartTitle ==='Science_field') {
            setTooltipData([{ [label]: ' Number of PI:' + numeral(value).format('0') }]);
        }
        else {
            setTooltipData([{ [label]: numeral(value).format('0') }]);
        }
        setTooltipPosition({
            left: event.clientX + 24,
            top: event.clientY + 24,
        });
        setShowTooltip(true);
        setTooltipOpacity(1);
    };
    const handleBarChartMouseLeave = (event: React.MouseEvent<HTMLDivElement>) => {
        setShowTooltip(false);
        setTooltipOpacity(0);
    };

    // Visualization
    const k = 20; // Top 20 items
    const p = 0.12; // Ratio of spacing to bar

    // Handle empty or invalid data
    if (!data || data.length === 0) {
        return (
          <div className="bar-chart" style={{ width, height: heightWithLabel }}>
            <div className="bars-container">
              <div style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--t-caption-color)',
                        fontSize: 'var(--t-caption-size)'
                    }}>
                No data available
              </div>
            </div>
          </div>
        );
    }

    // Data should already be sorted
    const topKData = data.slice(0, k);

    // Compute the max value, with a safety check
    const maxValue = topKData.length > 0 ? Math.max(...topKData.map(item => Object.values(item)[0])) : 0;

    // If the max value is 0 or negative, show the empty state
    if (maxValue <= 0) {
        return (
          <div className="bar-chart" style={{ width, height: heightWithLabel }}>
            <div className="bars-container">
              <div style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--t-caption-color)',
                        fontSize: 'var(--t-caption-size)'
                    }}>
                No valid data
              </div>
            </div>
          </div>
        );
    }

    // Compute the width and spacing of each bar
    const totalBarWidth = width / k;
    const margin = p * totalBarWidth; // Compute margin
    const barWidth = (1-p)*totalBarWidth; // Compute the bar width

    return (
      <div className="bar-chart" style={{ width, height: heightWithLabel }}>
        {chartTitle === 'University' && (
          // Same legend style as the PI View's Gender / Career Age legends (index.scss)
          <div className="legend">
            <div className="legend-item">
              <span className="legend-color" style={{ backgroundColor: themeColor.defaultMode.barChartBarColor }}></span>
              <span className="legend-name">US R1 Univ.</span>
            </div>
            <div className="legend-item">
              <span className="legend-color" style={{ backgroundColor: '#dad7cd' }}></span>
              <span className="legend-name">Others</span>
            </div>
          </div>
            )}
        <div className="bars-container">
          {topKData.map((item, index) => {
                    const label = Object.keys(item)[0];
                    const value = item[label];
                    const idString = `${label}|${value}`;
                    // Compute the bar height
                    const barHeight = (value / maxValue) * height;

                    // Set the color based on the condition
                    let barColor = themeColor.defaultMode.barChartBarColor;
                    if (chartTitle === 'University' && (!usR1Universities[label])) {
                        barColor = '#dad7cd';
                    }

                    return (
                      <div className="bar-wrapper" key={index} style={{ width: totalBarWidth }}>
                        <div
                          className="bar"
                          id={idString}
                          style={{
                                    height: barHeight,
                                    width: barWidth,
                                    margin: `0 ${margin}px`,
                                    background: barColor,
                                    borderRadius: '1px 1px 0 0'
                                }}
                          onMouseEnter={(e) => handleBarChartMouseEnter(e)}
                          onMouseLeave={(e) => handleBarChartMouseLeave(e)}
                                >
                        </div>
                      </div>
                    );
                })}
        </div>
        <SideViewTooltipComponent
          tooltipPosition={tooltipPosition}
          tooltipOpacity={tooltipOpacity}
          tooltipData={tooltipData}
            />
      </div>
    );
};

export default BarChart;
