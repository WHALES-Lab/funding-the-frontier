import { FunctionComponent as FC } from 'react';
import { Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import './index.scss';

import { commonComponentsStyle, themeColor } from '../../../../types/style.global';

interface SubTitleProps {
  title: string;
  help?: string; // Optional explanation, shown on hover over a small ? icon after the title
}

const SubTitle: FC<SubTitleProps> = (props) => {
  const { title, help } = props;

  const background = commonComponentsStyle.SubTitle.background;
  const justifyContent = commonComponentsStyle.SubTitle.justifyContent;
  const textMargin = commonComponentsStyle.SubTitle.textMargin;
  const backgroundColor = commonComponentsStyle.SubTitle.backgroundColor;

  return (
    (title !== 'Impacts') ?
      (<div className="subtitle-main-div" style={{ background: backgroundColor }}>
        <div className="anchor" style={{ backgroundColor: themeColor.defaultMode.barChartBarColor }}></div>
        <div className="text">{title}</div>
        {help &&
          <Tooltip title={help}>
            <QuestionCircleOutlined className="subtitle-help" aria-label={help} />
          </Tooltip>}
      </div>)
    : (
      <div className="subtitle-main-div"
        style={ (title === 'Impacts') ? {
          background,
          justifyContent,
        } : {}}
      >
        <div className="text" style={{ margin: textMargin }}>{title}
        </div>
        <div className="anchor"></div>
      </div>
    )

  );
};

export default SubTitle;
