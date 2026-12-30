import { FunctionComponent as FC } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.scss';

// Import component
import Dashboard from './components/Dashboard';

import { ConfigProvider, Layout } from 'antd';
import { useResponsiveTier, antdTokensForTier } from '../hooks/useResponsiveTier';

const { Content } = Layout;

const App: FC = () => {

  // Responsive antd tokens (font size / control height follow the layout tier)
  const tier = useResponsiveTier();
  const antdTokens = antdTokensForTier(tier);
  const smallFontSize = antdTokens.fontSize - 1;

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: 'white', // https://ant.design/docs/react/customize-theme
          colorSplit: 'rgba(5, 5, 5, 0.06)',
          colorText: '#4e4e4e',
          colorBgLayout: 'white', // Background
          fontSize: antdTokens.fontSize,
          // Modern (Apple-HIG-like) shape & type — see common/_antd-modern.scss
          fontFamily: 'var(--app-font)',
          borderRadius: 10,
          borderRadiusSM: 8,
          borderRadiusLG: 14,
          controlInteractiveSize: 18,
          motionEaseInOut: 'cubic-bezier(0.32, 0.72, 0, 1)',
          controlHeight: antdTokens.controlHeight,
          controlHeightSM: antdTokens.controlHeightSM,
        },
        components: {
          Radio: {
            radioSize: 12,
            dotSize: 6,
          },
          Form: {
            labelFontSize: antdTokens.fontSize - 1,
            itemMarginBottom: 6,
          },
          Slider: {
            // Customize slider text/tooltip font size
            fontSize: smallFontSize, // This controls the overall font size for slider
            controlSize: 8,
            dotSize: 6,
          },
          Select: {
            optionFontSize: smallFontSize,
          },
          Tooltip: {
            // This controls tooltip font size (including slider tooltips)
            fontSize: smallFontSize,
          },
        },
      }}
    >
      <Router>
        <Layout className="App">
          <Content>
            <Routes>
              <Route path="/explore/*" element={<Dashboard />} />
              <Route path="*" element={<Navigate to="/explore" replace />} />
            </Routes>
          </Content>
        </Layout>
      </Router>
    </ConfigProvider>
  );
};

export default App;
