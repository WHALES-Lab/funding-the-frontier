import React, { FunctionComponent as FC } from 'react';
import { TooltipTypes } from '../../../../types/data';
import './index.scss';

interface SideViewTooltipComponentProps {
  tooltipPosition: TooltipTypes.TooltipPosition;
  tooltipOpacity: number;
  tooltipData: TooltipTypes.TooltipDataUnit[];
}

const SideViewTooltipComponent: FC<SideViewTooltipComponentProps> = (props) => {
  const { tooltipPosition, tooltipOpacity, tooltipData } = props;

  return (
    <div className="tooltip" style={{
      left: tooltipPosition.left,
      top: tooltipPosition.top,
      opacity: tooltipOpacity,
      zIndex: tooltipOpacity === 0 ? -10:10,
    }} >
      {tooltipData.map((dataUnit, index) => {
          const attributeName = Object.keys(dataUnit)[0]; // Get the key name
          const value = dataUnit[attributeName]; // Get the corresponding value

          return (
            <React.Fragment key={index}>
              <div className="tooltip-title">{attributeName}</div>
              <div className="tooltip-content">{value}</div>
            </React.Fragment>
          );
        })}
    </div>
  );
};

export default SideViewTooltipComponent;
