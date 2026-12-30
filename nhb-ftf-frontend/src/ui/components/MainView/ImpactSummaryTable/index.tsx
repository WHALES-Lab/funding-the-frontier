import { FunctionComponent as FC } from 'react';
import './index.scss';

import { MainViewTypes } from '../../../../types/data';

import TableCell from './TableCell';

var numeral = require('numeral');

interface ImpactSummaryTableProps {
  data: MainViewTypes.ImpactSummaryViewData;
}

const ImpactSummaryTable: FC<ImpactSummaryTableProps> = (props) => {
  const { data } = props;

  const firstRowAttrList: string[] = [
    'fundingAmount', 'numGrant',
    'numPaper', 'numPatent', 'numClinicalTrial',
  ];
  const thirdRowAttrList: string[] = [
    'numCitingPaper', 'numCitingPatent', 'numCitingClinicalTrial', 'numCitingPolicy', 'numCitingNews',
  ];

  const firstRowElementList: JSX.Element[] = firstRowAttrList.map(
    (attrName: string, index: number) => <TableCell key={index} attrName={data[attrName].attrName} attrValue={
      attrName === 'fundingAmount'
      ? `${numeral(data[attrName].attrValue).format('0,0')} USD`
      : numeral(data[attrName].attrValue).format('0,0')
    }/>
  );
  const thirdRowElementList: JSX.Element[] = thirdRowAttrList.map(
    (attrName: string, index: number) => <TableCell key={index + 5} attrName={data[attrName].attrName} attrValue={numeral(data[attrName].attrValue).format('0,0')}/>
  );

  const allElementList: JSX.Element[] = [...firstRowElementList, ...thirdRowElementList];

  return (
    <div className="impact-summary-table-div">
      <div className="title-div">Summary</div>
      <div className="content-div-adjusted">
        { allElementList }
      </div>
    </div>
  );
};

export default ImpactSummaryTable;
