import { FunctionComponent as FC, Ref } from 'react';
import { Link } from 'react-router-dom';
import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { QuestionOutlined, PlayCircleOutlined, CompassOutlined } from '@ant-design/icons';
import logoNavbar from '../../../assets/logo-navbar.svg';
import './index.scss';

/** Entries of the help menu: "Video" (help) and "Tour" (guide) */
export type HelpMenuAction = 'help' | 'guide';

interface TopNavProps {
  /** Guided-tour anchors */
  brandRef: Ref<HTMLAnchorElement>;
  helpMenuRef: Ref<HTMLDivElement>;
  /** Opens the help video or the guided tour */
  onMenuAction: (action: HelpMenuAction) => void;
}

const HELP_MENU_ITEMS: MenuProps['items'] = [
  { key: 'help', icon: <PlayCircleOutlined />, label: 'Video' },
  { key: 'guide', icon: <CompassOutlined />, label: 'Tour' },
];

/** The nav bar: the logo, and on the right the help menu. */
const TopNav: FC<TopNavProps> = ({ brandRef, helpMenuRef, onMenuAction }) => (
  <nav className="ftf-nav" aria-label="Site">
    <Link to="/explore" className="ftf-wordmark" ref={brandRef}>
      <img src={logoNavbar} alt="Funding the Frontier" width={217} height={28} />
    </Link>
    <div className="nav-right">
      <Dropdown
        menu={{ items: HELP_MENU_ITEMS, onClick: ({ key }) => onMenuAction(key as HelpMenuAction) }}
        trigger={['click']}
        placement="bottomRight"
        overlayClassName="help-menu-dropdown"
        popupRender={(menu) => <div className="help-menu-panel">{menu}</div>}
      >
        <div className="help-menu-trigger" ref={helpMenuRef} title="Help">
          <span className="help-menu-label">Help</span>
          <span className="help-menu-icon"><QuestionOutlined /></span>
        </div>
      </Dropdown>
    </div>
  </nav>
);

export default TopNav;
