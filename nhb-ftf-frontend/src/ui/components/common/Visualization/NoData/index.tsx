import { FunctionComponent as FC } from 'react';

/** Shown in place of a chart without data, e.g. when no grant matches the query. */
const NoData: FC<{ width: number; height: number }> = ({ width, height }) => (
  <div
    style={{
      width,
      height,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      lineHeight: 'normal',
      color: 'var(--t-caption-color)',
      fontSize: 'var(--t-caption-size)',
    }}
  >
    No data available
  </div>
);

export default NoData;
