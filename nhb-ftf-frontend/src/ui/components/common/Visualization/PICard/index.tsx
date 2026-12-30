import { FunctionComponent as FC, useRef, useState, useEffect } from 'react';
import './index.scss';

import { GlobalStyle } from '../../../../../types/style';
import { themeColor } from '../../../../../types/style.global';
import { PIViewTypes } from '../../../../../types/data';
import { HomeFilled, PhoneFilled, MailFilled, CaretLeftFilled, UserOutlined } from '@ant-design/icons';

import { Avatar } from 'antd';

interface PICardProps {
  viewParam: GlobalStyle.ViewSize;
  PIStatisticsData: PIViewTypes.PIStatisticsUnit;
  isPredictionMode?: boolean; // Prediction PI list: purple name + Funded / Not yet funded tag
}

const PICard: FC<PICardProps> = (props) => {

  const { PIStatisticsData, isPredictionMode = false } = props;

  // Avatar size follows the card's own width (not the window), 40–72px
  const cardRef = useRef<HTMLDivElement>(null);
  const [avatarSize, setAvatarSize] = useState(64);
  useEffect(() => {
    if (!cardRef.current) return;
    let frame = 0;
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w <= 0) return;
      // In the next frame: the avatar can change the card's height, and a change within the
      // callback makes the browser report a "ResizeObserver loop"
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setAvatarSize(Math.round(Math.max(40, Math.min(72, w * 0.2)))));
    });
    ro.observe(cardRef.current);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); };
  }, []);

  // Historical list: brown name. Prediction list: purple name and a Funded / Not yet funded tag.
  const isFunded: boolean = PIStatisticsData.demographicInfo.isFunded ?? PIStatisticsData.demographicInfo.isInSubInstitute;
  const nameColor: string = isPredictionMode
    ? themeColor.defaultMode.piCardColorNotSubInstituion
    : (PIStatisticsData.demographicInfo.isInSubInstitute === true ? themeColor.defaultMode.piCardColorSubInstituion : themeColor.defaultMode.piCardColorNotSubInstituion);
  const isNotYetFunded: boolean = isPredictionMode && !isFunded; // Marked with a left arrow after the name
  const weblink: string = `https://app.dimensions.ai/details/entities/publication/author/${PIStatisticsData.researcherID}`;

  // Get avatar image
  let avatarSrc = null;

  return (
    <div className="PICardDiv"
      ref={cardRef}
      style={{
          height: 'auto',
        }}
      >
      <div className="card-avatar-and-text-info">
        <div className="cardAvatar">
          <Avatar size={avatarSize} src={avatarSrc} style={{ backgroundColor: '#ab9587', opacity: 0.7 }}>
            <UserOutlined style={{ fontSize: avatarSize / 2, color:'#ffffff' }} />
          </Avatar>
        </div>
        <div className="cardText">
          <div className={`cardName1 ${isPredictionMode ? 'with-tag' : ''}`} style={{ color: nameColor }}>
            {isPredictionMode && (
            <span
              className={`cardFundedTag ${isFunded ? 'funded' : 'not-funded'}`}
              style={{
                        borderColor: nameColor,
                        color: isFunded ? '#ffffff' : nameColor,
                        backgroundColor: isFunded ? nameColor : 'transparent',
                      }}
                    >
              {isFunded ? 'Funded' : 'Not yet funded'}
            </span>
                  )}
            <span className="cardNameText">
              {PIStatisticsData.demographicInfo['fullName']}
              {isNotYetFunded && <CaretLeftFilled className="cardNotFundedArrow" aria-label="Not yet funded" />}
            </span>
          </div>
          <div className="cardOrganizationName">
            {PIStatisticsData.demographicInfo['organizationName']}
          </div>
          <div className="metric cardCareerAge">
            Career Age: {
                    PIStatisticsData.demographicInfo['careerAge'] <= 10 ?
                    `junior (${PIStatisticsData.demographicInfo['careerAge']} years)` :
                    PIStatisticsData.demographicInfo['careerAge'] <= 30 ?
                    `middle (${PIStatisticsData.demographicInfo['careerAge']} years)` :
                    `senior (${PIStatisticsData.demographicInfo['careerAge']} years)`
                  }
          </div>
          <div className="metric cardHIndex">
            H-Index: {PIStatisticsData.scisciIndex['hIndex']}
          </div>
          <div className="metric cardProductivity">
            Productivity: {PIStatisticsData.scisciIndex['productivity']}
          </div>
          <div className="metric cardTotalPublications">
            Total Publications: {PIStatisticsData.scisciIndex['totalPublications']}
          </div>
          <div className="metric cardTotalGrants">
            Total Grants: {PIStatisticsData.scisciIndex['totalGrants']}
          </div>
        </div>
      </div>
      <div className="card-detail-info">
        <div className="cardDetail">
          <div className="cardDetailText">
            <a href={weblink} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
              Details
            </a>
          </div>
          <div className="cardDetailIconList">
            <div className="cardDetailIcon1"><HomeFilled style={{ fontSize: '16px', color:'#00000070' }}/></div>
            <div className="cardDetailIcon2"><PhoneFilled style={{ fontSize: '16px', color:'#00000070' }} /></div>
            <div className="cardDetailIcon3"><MailFilled style={{ fontSize: '16px', color:'#00000070' }} /></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PICard;
