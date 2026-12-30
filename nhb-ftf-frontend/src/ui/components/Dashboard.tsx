import { useEffect, useMemo, useRef, useState } from 'react';
import './Dashboard.scss';

import chromeLogoUrl from '../../assets/chrome.png';
import firefoxLogoUrl from '../../assets/firefox.png';

// Import global styles
import { viewSize, panelStyle } from '../../types/style.global';

// Import customized components
import MainView from './MainView';
import QueryView from './SideView/QueryView';
import GrantView from './SideView/GrantView';
import PIView from './SideView/PIView';
import ImpactStatisticsView from './SideView/ImpactStatisticsView';
import ImpactEntityView from './SideView/ImpactEntityView';

// Import AntD component
import {
  PushpinOutlined,
  CloseOutlined,
  LeftOutlined,
  RightOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import { Layout, Modal, Tour, Alert, Tooltip } from 'antd';
import type { TourProps } from 'antd';
import { buildTourSteps } from '../../tour_data';
import TopNav, { HelpMenuAction } from './TopNav';

const { Content } = Layout;

// The guided tour opens by itself only on the first visit in a browser.
// After that it is opened from "Tour" in the help menu.
const TOUR_SEEN_KEY = 'ftfTourSeen';

function Dashboard() {
  // Small-screen tip (shown below 1024px, dismissible for the session)
  const [isSmallScreenTipClosed, setIsSmallScreenTipClosed] = useState<boolean>(
    () => sessionStorage.getItem('ftf-small-screen-tip-closed') === '1'
  );
  // Right column (Impact Type + Impact Entity views): docked in the grid, or
  // floating as a drawer pinned to the right edge of the page (desktop only).
  // Always start docked on page load (drawer mode is per-session, not remembered).
  const [isRightDrawerMode, setIsRightDrawerMode] = useState<boolean>(false);
  const [isRightDrawerOpen, setIsRightDrawerOpen] = useState<boolean>(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<number>(0);
  const hasAutoOpenedTourRef = useRef<boolean>(false);

  // Clean up the old persisted flag that used to restore drawer mode on refresh
  useEffect(() => { localStorage.removeItem('ftf-right-drawer-mode'); }, []);
  // Esc closes the floating drawer (same as antd Drawer's keyboard behaviour)
  useEffect(() => {
    if (!isRightDrawerMode || !isRightDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') { cancelDrawerPreview(); setIsRightDrawerOpen(false); } };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRightDrawerMode, isRightDrawerOpen]);
  const rightDrawerRef = useRef<HTMLDivElement>(null);

  // Floating the views shows the drawer briefly, then tucks it away behind its "Impact Views" tab,
  // so the user sees where the views went. Once opened from the tab, the drawer stays open
  // until its close button or the tab is clicked again (or Esc).
  const DRAWER_PREVIEW_MS = 300 + 500;   // Slide-in (App.scss) + a short stay
  const drawerPreviewTimerRef = useRef<number | null>(null);
  const cancelDrawerPreview = () => {
    if (drawerPreviewTimerRef.current !== null) {
      window.clearTimeout(drawerPreviewTimerRef.current);
      drawerPreviewTimerRef.current = null;
    }
  };
  useEffect(() => cancelDrawerPreview, []);

  // The user guide points at the impact views, so make sure they are visible
  useEffect(() => {
    if (isTourOpen && isRightDrawerMode) {
      cancelDrawerPreview();
      setIsRightDrawerOpen(true);
    }
  }, [isTourOpen, isRightDrawerMode]);

  const floatRightViews = () => {
    setIsRightDrawerMode(true);
    setIsRightDrawerOpen(true);
    cancelDrawerPreview();
    drawerPreviewTimerRef.current = window.setTimeout(() => {
      drawerPreviewTimerRef.current = null;
      setIsRightDrawerOpen(false);
    }, DRAWER_PREVIEW_MS);
  };
  const closeRightDrawer = () => { cancelDrawerPreview(); setIsRightDrawerOpen(false); };
  const toggleRightDrawer = () => { cancelDrawerPreview(); setIsRightDrawerOpen(open => !open); };

  // Docked: the float handle sits level with the gap between the two right-hand views
  // (fixed to the window, so it is placed from their measured position)
  const [floatHandleTop, setFloatHandleTop] = useState<number | null>(null);
  useEffect(() => {
    if (isRightDrawerMode) return undefined;
    const typeEl = impactTypeRef.current;
    const entityEl = entityRef.current;
    if (!typeEl || !entityEl) return undefined;
    const place = () => {
      const top = (typeEl.getBoundingClientRect().bottom + entityEl.getBoundingClientRect().top) / 2;
      setFloatHandleTop(Math.round(top));
    };
    place();
    // Folding a view or resizing the window moves the gap. In the next frame, not within the callback
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    });
    observer.observe(typeEl);
    observer.observe(entityEl);
    const column = rightDrawerRef.current;
    column?.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      column?.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
    };
  }, [isRightDrawerMode]);
  const dockRightViews = () => { cancelDrawerPreview(); setIsRightDrawerMode(false); setIsRightDrawerOpen(false); };

  // Tour anchors
  const introRef = useRef<HTMLAnchorElement | null>(null);
  const queryRef = useRef<HTMLDivElement | null>(null);
  const grantRef = useRef<HTMLDivElement | null>(null);
  const piRef = useRef<HTMLDivElement | null>(null);
  const impactTypeRef = useRef<HTMLDivElement | null>(null);
  const landscapeRef = useRef<HTMLDivElement | null>(null);
  const entityRef = useRef<HTMLDivElement | null>(null);
  const historicalRef = useRef<HTMLDivElement | null>(null);
  const helpRef = useRef<HTMLDivElement | null>(null);

  const tourSteps: TourProps['steps'] = useMemo(() => buildTourSteps({
    introRef,
    queryRef,
    grantRef,
    piRef,
    impactTypeRef,
    landscapeRef,
    entityRef,
    historicalRef,
    helpRef,
  }), [introRef, queryRef, grantRef, piRef, impactTypeRef, landscapeRef, entityRef, historicalRef, helpRef]);

  // Tour media mapping (shown inside the popup instead of covering the views)
  const mediaByStep = useMemo(() => ({
    1: { type: 'video', src: '/tour_references/v3-20250909/1.mp4' },
    2: { type: 'video', src: '/tour_references/v3-20250909/2.mp4' },
    3: { type: 'video', src: '/tour_references/v3-20250909/3.mp4' },
    4: { type: 'video', src: '/tour_references/v3-20250909/4.mp4' },
    5: { type: 'video', src: '/tour_references/v3-20250909/5.mp4' },
    6: { type: 'video', src: '/tour_references/v3-20250909/6.mp4' },
    7: { type: 'video', src: '/tour_references/v3-20250909/7.mp4' },
    8: { type: 'video', src: '/tour_references/v3-20250909/8.mp4' },
    9: { type: 'video', src: '/tour_references/v3-20250909/0915-compressed.mp4' },
  } as Record<number, { type: 'image' | 'video'; src: string }>), []);

  const enhancedSteps: TourProps['steps'] = useMemo(() => {
    const base = tourSteps || [];
    return base.map((step, index) => {
      const media = (() => {
        const m = mediaByStep[index];
        if (!m) return null;

        // Special handling for step 7 (Prediction Mode): contains two videos and two text sections
        if (index === 7) { // Step 7 (0-based index)
          return (
            <div>
              {/* First video: Landscape View */}
              <div className="tour-media" style={{ marginTop: 8 }}>
                <video src={mediaByStep[7].src} controls autoPlay loop muted playsInline />
              </div>
              {/* First text section */}
              <div style={{ marginTop: 8, marginBottom: 8 }}>
                <p>Switch to prediction mode to explore future investment opportunities. </p>
                <p><span style={{ color: '#7F5539', fontWeight: 'bold' }}>Click</span> an impact topic node to display the distribution of recent high-prediction-score grants (highlighted with <span style={{ color: '#AE7BAC', fontWeight: 'bold' }}>a purple ring</span>) and the corresponding PI information (listed in the PI List). </p>
                <p><span style={{ color: '#7F5539', fontWeight: 'bold' }}>Hover</span> over a grant node to view a word cloud of these high-prediction-score grants.</p>
              </div>
              {/* Second video: PI List */}
              <div className="tour-media" style={{ marginTop: 8 }}>
                <video src={mediaByStep[4].src} controls autoPlay loop muted playsInline />
              </div>
              {/* Second text section */}
              <div style={{ marginTop: 8, marginBottom: 8 }}>
                <p>Browse PIs associated with these high-prediction-score grants. <span style={{ color: '#AE7BAC', fontWeight: 'bold' }}>PI names highlighted in purple</span> indicate researchers who have not yet received funding from the selected agency (missing opportunities).</p>
              </div>
            </div>
          );
        }

        if (index === 9) {
          return (
            <></>
          );
        }

        // Normal handling for the other steps
        if (m.type === 'video') {
          return (
            <div className="tour-media" style={{ marginTop: 8 }}>
              <video src={m.src} controls autoPlay loop muted playsInline />
            </div>
          );
        }
        return (
          <div className="tour-media" style={{ marginTop: 8 }}>
            <img src={m.src} alt={step?.title as string} />
          </div>
        );
      })();

      const description = (
        <div>
          {media}
          {/* For step 7, hide the original description and show only the two custom text sections */}
          {index !== 7 && (
            <div style={{ marginTop: 8 }}>
              {step?.description}
            </div>
          )}
        </div>
      );

      return {
        ...step,
        description,
        nextButtonProps: {
          ...(step as any).nextButtonProps,
          children: index === base.length - 1 ? 'Finish' : 'Next',
          type: 'default',
        },
        prevButtonProps: index > 0 ? { children: 'Prev', type: 'default' } : undefined,
      };
    });
  }, [tourSteps, mediaByStep]);

  // Open the Tour from its first step once all its target nodes are mounted and laid out
  const openTourWhenReady = () => {
    const refsList = [introRef, queryRef, grantRef, piRef, impactTypeRef, landscapeRef, entityRef, historicalRef];
    const tryOpen = () => {
      const allReady = refsList.every(r => {
        const el = r.current;
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (allReady) {
        setTourStep(0);
        setIsTourOpen(true);
      } else {
        window.setTimeout(tryOpen, 200);
      }
    };
    window.setTimeout(tryOpen, 0);
  };

  // Auto-open the Tour on the user's first visit only, after the target nodes are mounted
  useEffect(() => {
    if (hasAutoOpenedTourRef.current) return;
    hasAutoOpenedTourRef.current = true;
    if (localStorage.getItem(TOUR_SEEN_KEY) === 'true') return;
    // Marked as soon as it is shown, so a refresh does not bring it back
    localStorage.setItem(TOUR_SEEN_KEY, 'true');
    openTourWhenReady();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Help modal handlers
  const showHelpModal = () => {
    setIsHelpModalOpen(true);
  };

  const handleHelpModalOk = () => {
    setIsHelpModalOpen(false);
  };

  const handleHelpModalCancel = () => {
    setIsHelpModalOpen(false);
  };

  // "Video" / "Tour" from the help menu in the top bar
  const onMenuAction = (action: HelpMenuAction) => {
    if (action === 'help') {
      showHelpModal();
    } else {
      setTourStep(0);
      setIsTourOpen(true);
    }
  };

  return (
    <div className="App">
      <Layout className="layout">
        <TopNav
          brandRef={introRef}
          helpMenuRef={helpRef}
          onMenuAction={onMenuAction}
        />
        <Layout className="body">
          <Content className="content">
            {!isSmallScreenTipClosed &&
              <Alert
                className="small-screen-tip"
                type="info"
                showIcon
                closable
                message="For the full side-by-side dashboard, use a screen at least 1280px wide. On smaller screens the views are stacked — scroll to see them all."
                onClose={() => {
                  sessionStorage.setItem('ftf-small-screen-tip-closed', '1');
                  setIsSmallScreenTipClosed(true);
                }}
              />
            }
            <div className={`view-layout${isRightDrawerMode ? ' right-as-drawer' : ''}`}>
              <div className="side-two-views">
                <div ref={queryRef} className="tour-host area-query">
                  <QueryView viewParam={viewSize.queryView} panelParam={panelStyle} viewName={'Query View'} />
                </div>
                <div ref={grantRef} className="tour-host area-grant">
                  <GrantView viewParam={viewSize.grantView} panelParam={panelStyle} viewName={'Grant View'} />
                </div>
                <div ref={piRef} className="tour-host area-pi">
                  <PIView viewParam={viewSize.PIView} panelParam={panelStyle} viewName={'PI View'} />
                </div>
              </div>
              <div className="main-view" ref={landscapeRef}>
                <MainView
                  viewParam={viewSize.mainView}
                  panelParam={panelStyle}
                  viewName={'Impact Landscape View'}
                  historicalRef={historicalRef}
                />
              </div>
              <div
                ref={rightDrawerRef}
                className={`side-two-views-right${isRightDrawerMode && isRightDrawerOpen ? ' is-open' : ''}`}
              >
                {/* Docked: small "float" button on the column edge. Floating: drawer header + edge handle. */}
                {!isRightDrawerMode &&
                  <Tooltip title="Float Impact Type &amp; Impact Entity views as a drawer" placement="left">
                    <button
                      type="button"
                      className="right-views-float-button"
                      onClick={floatRightViews}
                      aria-label="Float impact views as a drawer"
                      style={floatHandleTop !== null ? { top: floatHandleTop } : undefined}
                    >
                      {/* A round knob on the column edge, joined to the window edge by a short bar */}
                      <span className="float-handle-bar" />
                      <span className="float-handle-knob"><ExportOutlined /></span>
                    </button>
                  </Tooltip>
                }
                {isRightDrawerMode && <>
                  <button
                    type="button"
                    className="right-drawer-handle"
                    onClick={toggleRightDrawer}
                    aria-label={isRightDrawerOpen ? 'Hide impact views' : 'Show impact views'}
                    aria-expanded={isRightDrawerOpen}
                  >
                    {isRightDrawerOpen ? <RightOutlined /> : <LeftOutlined />}
                    <span className="right-drawer-handle-label">Impact Views</span>
                  </button>
                  <div className="right-drawer-header">
                    <span className="right-drawer-title">Impact Views</span>
                    <div className="right-drawer-extra">
                      <Tooltip title="Dock to layout">
                        <button type="button" className="right-drawer-icon-button" onClick={dockRightViews} aria-label="Dock impact views">
                          <PushpinOutlined />
                        </button>
                      </Tooltip>
                      <Tooltip title="Close (Esc)">
                        <button type="button" className="right-drawer-icon-button" onClick={closeRightDrawer} aria-label="Close impact views drawer">
                          <CloseOutlined />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                </>}
                <div ref={impactTypeRef} className="tour-host area-impact-type">
                  <ImpactStatisticsView viewParam={viewSize.impactStatisticsView} panelParam={panelStyle} viewName={'Impact Type View'} />
                </div>
                <div ref={entityRef} className="tour-host area-impact-entity">
                  <ImpactEntityView viewParam={viewSize.impactEntityView} panelParam={panelStyle} viewName={'Impact Entity View'} />
                </div>
              </div>
            </div>
          </Content>
        </Layout>
      </Layout>

      {/* AntD Tour with labeled buttons */}
      <Tour
        open={isTourOpen}
        steps={enhancedSteps}
        current={tourStep}
        onChange={(curr) => { setTourStep(curr); }}
        onClose={() => { setIsTourOpen(false); setTourStep(0); }}
      />

      {/* Help modal */}
      <Modal
        title="Help Information"
        closable={true}
        open={isHelpModalOpen}
        onOk={handleHelpModalOk}
        onCancel={handleHelpModalCancel}
        width="60vw"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Browser recommendation */}
          <div>
            <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>Recommended Browsers</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              For the best experience, please use
              <img src={chromeLogoUrl} alt="Chrome" style={{ height: '20px', margin: '0 4px' }} />
              or
              <img src={firefoxLogoUrl} alt="Firefox" style={{ height: '20px', margin: '0 4px' }} />
              .
            </div>
          </div>

          {/* Project background */}
          <div>
            <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>Background</div>
            <div>This project aims to visualize the broad impact of science and science funding. Please view the demo video for more details:</div>
            <div className="tour-media" style={{ marginTop: 8 }}>
              <video src={mediaByStep[9].src} controls autoPlay loop muted playsInline />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default Dashboard;
