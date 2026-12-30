import { PIViewTypes, VisualizationTypes } from '../../../../../types/data';

export const prepareData = (data: PIViewTypes.RadarChartEntity[]): VisualizationTypes.RadarChartTypes.DataList[] => {
    const formattedData: VisualizationTypes.RadarChartTypes.DataList[] = [];
    data.forEach(entity => {
        Object.keys(entity).forEach(attr => {
          // For each attribute, create a DataPoint array
          const dataPoints: VisualizationTypes.RadarChartTypes.DataPoint[] = [];

          entity[attr].forEach(dataUnit => {
            Object.keys(dataUnit).forEach(key => {
              dataPoints.push({
                axis: key,
                value: dataUnit[key],
                attr: attr
              });
            });
          });

          // Add to the formattedData array
          formattedData.push({
            attr,
            dataPointList: dataPoints
          });
        });
      });

    return formattedData;
};
