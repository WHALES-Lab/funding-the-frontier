import { GlobalStyle } from './style';

// Global setting
export const themeColor: { [theme: string]: { [elementName: string]: any } } = {
  defaultMode: {
    colorPrimary: '#7F5539',
    baseColor: '#98ACC0',
    femaleColor: '#CC6594',
    maleColor: '#347DC1',
    piCardColorSubInstituion: '#B08968',
    piCardColorNotSubInstituion: '#AE7BAC',
    timelineColorSmall: 'white',
    timelineColorLarge: 'black',
    barChartHighlightColor: 'darkorange',

    barChartBarColor: '#AB9587',
    barChartBarHighlight: '#87ab95',

    areaChartLineColor: 'black',
    selectionColor: {
      highlight: '#d8b9864a',
      default: 'black',
      defaultCard: '#dad7cd',
    },
    mainviewColor: {
      fieldTypeGraph: {
        node: {
          default: '#a3b18a', // #5d8485, #688fb0 (highlight node)
          highlight: '#588157',
        },
        link: {
          default: '#a3b18a',
          highlight: '#588157',
        },
      },
    }
  },
};

// Sizes are CSS expressions: widths fill the grid cell defined in App.scss,
// heights come from the layout tokens in ui/common/_variables.scss.
export const viewSize: { [attrName: string]: GlobalStyle.ViewSize } = {
  systemSize: {
    width: '95vw', // Responsive width
    height: '100vh',
    margin: '0 auto',
    padding: 0,
  },
  queryView: {
    width: '100%',
    height: 'var(--h-query)',
    margin: '4',
    padding: '4',
  },
  queryViewFolded: {
    width: '100%',
    height: 45,
    margin: 4,
    padding: 4,
  },
  grantView: {
    width: '100%',
    height: 'var(--h-grant)',
    margin: '4',
    padding: '4',
  },
  PIView: {
    width: '100%',
    height: 'var(--h-pi)',
    margin: '0.5rem',
    padding: '0.5rem',
  },
  impactStatisticsView: {
    width: '100%',
    height: 'var(--h-impact-type)',
    margin: '4',
    padding: '4',
  },
  impactEntityView: {
    width: '100%',
    height: 'var(--h-impact-entity)',
    margin: '4',
    padding: '4',
  },
  mainView: {
    width: '100%',
    height: 'var(--h-main)',
    margin: '4',
    padding: '4',
  },
  mainviewImpactSummary: {
    width: 'auto',
    height: '8vh', // Not used
    margin: '4',
    padding: '4',
  },
  mainviewGraphDiv: {
    width: '100%',
    height: '0',
    margin: '4',
    padding: '4',
  },
  PIStatisticsViewCard: {
    width: '17vw',
    height: 215,
    margin: 20,
    padding: 4,
  },
  PIStatisticsViewCardList: {
    width: '17vw',
    height: '40vh',
    margin: '4',
    padding: '4',
  },
};

export const panelStyle: GlobalStyle.PanelStyle = {
  panelHeaderHeight: 36,
  margin: 0, // Spacing between panels comes from the CSS --gap variable
  padding: 0,
};

// Common components style
export const commonComponentsStyle = {
  SubTitle: {
    background: 'linear-gradient(to left, rgba(181, 194, 210, 0.3), rgba(181, 194, 210, 0))',
    justifyContent: 'flex-end',
    textMargin: '0 10px 0 0',
    backgroundColor: '',
  },
};

// Visualization style
export const visualizationStyle: { [chartName: string]: { [attrName: string]: any } } = {
  Scatterplot: {
    grantFieldColorMap: {
      'Creative Arts And Writing':'#e9c46a',
      'Human Society': '#e9c46a',
      'History, Heritage And Archaeology': '#e9c46a',
      'Language, Communication And Culture': '#e9c46a',
      'Philosophy And Religious Studies': '#e9c46a',

      'Education': '#f4a261',
      'Law And Legal Studies': '#f4a261',
      'Economics': '#f4a261',
      'Commerce, Management, Tourism And Services': '#f4a261',

      'Psychology':  '#e76f51',
      'Mathematical Sciences': '#e76f51',
      'Physical Sciences': '#e76f51',

      'Built Environment And Design': '#2a9d8f',
      'Agricultural, Veterinary And Food Sciences': '#2a9d8f',
      'Earth Sciences': '#2a9d8f',
      'Environmental Sciences': '#2a9d8f',

      'Health Sciences': '#336699',
      'Biological Sciences': '#1d3557',
      'Biomedical And Clinical Sciences': '#5f797bff',

      'Chemical Sciences':'#1d3557',

      'Engineering': '#4a6fa5',
      'Information And Computing Sciences': '#4a6fa5',
    },
  },
  Wordle: {
    wordSize: 250,
    fontSizeRange: [12, 36],
    padding: 6,
  },
};

// Grant View: style
export const grantViewStyle = {
  scatterplot: {
    margin: 16,
  },
  barChart: {
    width: 324,
    height: 60,
    labelHeight: 20,
    labelMarginBottom: 8,
  },
  timeline: {
    width: 324,
    height: 60,
  },
};

// PI View style
export const piViewStyle = {
  colorMapGender: {
    Female: '#92b9bd',
    Male: '#967d69',
  },
  colorMapCareerAge: {
    Senior: '#504631',
    Middle: '#967d69',
    Junior: '#caccc5'
  },
  barChart: {
    width: 324,
    height: 60,
    labelHeight: 20,
    labelMarginBottom: 8,
    legendMarginBottom: 16,   // University legend -> bars (BarChart .legend margin-bottom)
  },
  areaChart: {
    width: 324,
    height: 66,
    labelHeight: 20,
    labelMarginBottom: 8,
  },
};

// Impact Statistics View style
export const impactStatisticsViewStyle = {
  areaChart: {
    height: 60,
  },
};

// Impact Entity View style
export const impactEntityViewStyle = {
  barChart: {
    height: 60,
    labelHeight: 20,
    labelMarginBottom: 8,
  },
};
