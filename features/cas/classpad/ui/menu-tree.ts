// Menu trees for the Main screen. `sep` draws a rule after the item;
// `inferred` marks a submenu whose contents and order are a guess.
export type MenuNode = { l: string; sep?: boolean; inferred?: boolean; s?: MenuNode[]; /** A check box before the label: its state. */ check?: boolean };

export const GEAR_MENU: MenuNode[] = [
  {l:"Variable Manager"},
  {l:"View Window", sep:true},
  {l:"Basic Format"},
  {l:"Graph Format"},
  {l:"Geometry Format"},
  {l:"Advanced Format"},
  {l:"Financial Format"},
  {l:"Default Setup", sep:true},
  {l:"Main", sep:true},
  {l:"Keyboard", sep:true},
  {l:"Close"}
];

export const EDIT_MENU: MenuNode[] = [
  {l:"Undo/Redo", sep:true},
  {l:"Cut"},
  {l:"Copy"},
  {l:"Paste"},
  {l:"Select All"},
  {l:"Delete", sep:true},
  {l:"Clear All Variables"},
  {l:"Clear All"}
];

export const ACTION_MENU: MenuNode[] = [
  {l:"Transformation", s:[
    {l:"approx"},
    {l:"simplify"},
    {l:"expand"},
    {l:"factor", s:[
      {l:"factor"},
      {l:"rFactor"},
      {l:"factorOut"}
    ]},
    {l:"combine"},
    {l:"collect", sep:true},
    {l:"tExpand"},
    {l:"tCollect", sep:true},
    {l:"expToTrig"},
    {l:"trigToExp", sep:true},
    {l:"Fraction", s:[
      {l:"toFrac"},
      {l:"propFrac"}
    ]},
    {l:"DMS", inferred:true, s:[
      {l:"dms"},
      {l:"toDMS"}
    ]}
  ]},
  {l:"Advanced", s:[
    {l:"solve"},
    {l:"dSolve", sep:true},
    {l:"taylor"},
    {l:"laplace"},
    {l:"invLaplace"},
    {l:"fourier"},
    {l:"invFourier"},
    {l:"FFT"},
    {l:"IFFT"}
  ]},
  {l:"Calculation", s:[
    {l:"diff"},
    {l:"impDiff"},
    {l:"∫"},
    {l:"lim"},
    {l:"Σ"},
    {l:"∏"},
    {l:"rangeAppoint"},
    {l:"mod", sep:true},
    {l:"line", inferred:true, s:[
      {l:"tanLine"},
      {l:"normal"},
      {l:"arcLen"}
    ]},
    {l:"fMin/fMax", s:[
      {l:"fMin"},
      {l:"fMax"}
    ]},
    {l:"gcd/lcm", s:[
      {l:"gcd"},
      {l:"lcm"}
    ]},
    {l:"fraction", inferred:true, s:[
      {l:"denominator"},
      {l:"numerator"}
    ]}
  ]},
  {l:"Complex", s:[
    {l:"arg"},
    {l:"conjg"},
    {l:"re"},
    {l:"im"},
    {l:"cExpand", sep:true},
    {l:"compToPol"},
    {l:"compToTrig"},
    {l:"compToRect"}
  ]},
  {l:"List", s:[
    {l:"Create", inferred:true, s:[
      {l:"seq"},
      {l:"augment"},
      {l:"fill"},
      {l:"subList"},
      {l:"shift"},
      {l:"rotate"},
      {l:"sortA"},
      {l:"sortD"},
      {l:"listToMat"},
      {l:"matToList"}
    ]},
    {l:"Statistics", s:[
      {l:"min"},
      {l:"max"},
      {l:"mean"},
      {l:"median"},
      {l:"mode"},
      {l:"Q1"},
      {l:"Q3"},
      {l:"percentile", sep:true},
      {l:"stdDev"},
      {l:"variance"}
    ]},
    {l:"Calculation", s:[
      {l:"dim"},
      {l:"sum"},
      {l:"prod"},
      {l:"cuml"},
      {l:"△list"},
      {l:"percent"},
      {l:"polyEval"},
      {l:"sequence"},
      {l:"sumSeq"}
    ]}
  ]},
  {l:"Matrix", s:[
    {l:"Create", inferred:true, s:[
      {l:"trn"},
      {l:"augment"},
      {l:"ident"},
      {l:"fill"},
      {l:"subMat"},
      {l:"diag"},
      {l:"listToMat"},
      {l:"matToList"}
    ]},
    {l:"Calculation", s:[
      {l:"dim"},
      {l:"det"},
      {l:"norm"},
      {l:"rank", sep:true},
      {l:"ref"},
      {l:"rref", sep:true},
      {l:"eigVl"},
      {l:"eigVc", sep:true},
      {l:"LU"},
      {l:"QR"}
    ]},
    {l:"Row&Column", inferred:true, s:[
      {l:"swap"},
      {l:"mRow"},
      {l:"mRowAdd"},
      {l:"rowAdd"},
      {l:"rowDim"},
      {l:"rowNorm"},
      {l:"colDim"},
      {l:"colNorm"}
    ]}
  ]},
  {l:"Vector", s:[
    {l:"augment"},
    {l:"fill"},
    {l:"dim"},
    {l:"unitV", sep:true},
    {l:"angle"},
    {l:"norm", sep:true},
    {l:"crossP"},
    {l:"dotP", sep:true},
    {l:"toRect"},
    {l:"toPol"},
    {l:"toSph"},
    {l:"toCyl"}
  ]},
  {l:"Equation/Inequality", inferred:true, s:[
    {l:"solve"},
    {l:"dSolve", sep:true},
    {l:"rewrite"},
    {l:"exchange"},
    {l:"eliminate"},
    {l:"absExpand"},
    {l:"andConnect", sep:true},
    {l:"getRight"},
    {l:"getLeft", sep:true},
    {l:"Logic", inferred:true, s:[
      {l:"and"},
      {l:"or"},
      {l:"xor"},
      {l:"not"}
    ]}
  ]},
  {l:"Assistant", inferred:true, s:[
    {l:"arrange"},
    {l:"replace"},
    {l:"invert"},
    {l:"Clear_a_z"}
  ]},
  {l:"Distribution/Inv. Dist", s:[
    {l:"Continuous", s:[
      {l:"normPDf"},
      {l:"normCDf"},
      {l:"tPDf"},
      {l:"tCDf"},
      {l:"chiPDf"},
      {l:"chiCDf"},
      {l:"fPDf"},
      {l:"fCDf"}
    ]},
    {l:"Discrete", s:[
      {l:"binomialPDf"},
      {l:"binomialCDf"},
      {l:"poissonPDf"},
      {l:"poissonCDf"},
      {l:"geoPDf"},
      {l:"geoCDf"},
      {l:"hypergeoPDf"},
      {l:"hypergeoCDf"}
    ]},
    {l:"Inverse", s:[
      {l:"invNormCDf"},
      {l:"invTCDf"},
      {l:"invChiCDf"},
      {l:"invFCDf"},
      {l:"invBinomialCDf"},
      {l:"invPoissonCDf"},
      {l:"invGeoCDf"},
      {l:"invHypergeoCDf"}
    ]}
  ]},
  {l:"Financial", inferred:true, s:[ {l:"simpInt"}, {l:"simpFV"}, {l:"cmpdFV"}, {l:"cmpdIR"}, {l:"cmpdN"}, {l:"cmpdPmt"}, {l:"cmpdPV"}, {l:"cashIRR"}, {l:"cashNFV"}, {l:"cashNPV"}, {l:"cashPBP"}, {l:"amortBal"}, {l:"amortInt"}, {l:"amortPrn"}, {l:"amortSumInt"}, {l:"amortSumPrn"}, {l:"convEff"}, {l:"convNom"}, {l:"priceCost"}, {l:"priceSell"}, {l:"priceMargin"}, {l:"dayCount"}, {l:"bondPriceDate"}, {l:"bondPriceTerm"}, {l:"bondYieldDate"}, {l:"bondYieldTerm"} ]},
  {l:"Command", s:[
    {l:"Define"},
    {l:"DispStat"},
    {l:"Clear_a_z"},
    {l:"DelVar", sep:true},
    {l:"Clear All Variables"}
  ]}
];

export const INTERACTIVE_MENU: MenuNode[] = [
  {l:"Transformation", s:[
    {l:"approx"},
    {l:"simplify"},
    {l:"expand"},
    {l:"factor", s:[
      {l:"factor"},
      {l:"rFactor"},
      {l:"factorOut"}
    ]},
    {l:"combine"},
    {l:"collect", sep:true},
    {l:"tExpand"},
    {l:"tCollect", sep:true},
    {l:"expToTrig"},
    {l:"trigToExp", sep:true},
    {l:"Fraction", s:[
      {l:"toFrac"},
      {l:"propFrac"}
    ]},
    {l:"DMS", inferred:true, s:[
      {l:"dms"},
      {l:"toDMS"}
    ]}
  ]},
  {l:"Advanced", s:[
    {l:"solve"},
    {l:"dSolve", sep:true},
    {l:"taylor"},
    {l:"laplace"},
    {l:"invLaplace"},
    {l:"fourier"},
    {l:"invFourier"},
    {l:"FFT"},
    {l:"IFFT"}
  ]},
  {l:"Calculation", s:[
    {l:"diff"},
    {l:"impDiff"},
    {l:"∫"},
    {l:"lim"},
    {l:"Σ"},
    {l:"∏"},
    {l:"rangeAppoint"},
    {l:"mod", sep:true},
    {l:"line", inferred:true, s:[
      {l:"tanLine"},
      {l:"normal"},
      {l:"arcLen"}
    ]},
    {l:"fMin/fMax", s:[
      {l:"fMin"},
      {l:"fMax"}
    ]},
    {l:"gcd/lcm", s:[
      {l:"gcd"},
      {l:"lcm"}
    ]},
    {l:"fraction", inferred:true, s:[
      {l:"denominator"},
      {l:"numerator"}
    ]}
  ]},
  {l:"Complex", s:[
    {l:"arg"},
    {l:"conjg"},
    {l:"re"},
    {l:"im"},
    {l:"cExpand", sep:true},
    {l:"compToPol"},
    {l:"compToTrig"},
    {l:"compToRect"}
  ]},
  {l:"List", s:[
    {l:"Create", inferred:true, s:[
      {l:"seq"},
      {l:"augment"},
      {l:"fill"},
      {l:"subList"},
      {l:"shift"},
      {l:"rotate"},
      {l:"sortA"},
      {l:"sortD"},
      {l:"listToMat"},
      {l:"matToList"}
    ]},
    {l:"Statistics", s:[
      {l:"min"},
      {l:"max"},
      {l:"mean"},
      {l:"median"},
      {l:"mode"},
      {l:"Q1"},
      {l:"Q3"},
      {l:"percentile", sep:true},
      {l:"stdDev"},
      {l:"variance"}
    ]},
    {l:"Calculation", s:[
      {l:"dim"},
      {l:"sum"},
      {l:"prod"},
      {l:"cuml"},
      {l:"△list"},
      {l:"percent"},
      {l:"polyEval"},
      {l:"sequence"},
      {l:"sumSeq"}
    ]}
  ]},
  {l:"Matrix", s:[
    {l:"Create", inferred:true, s:[
      {l:"trn"},
      {l:"augment"},
      {l:"ident"},
      {l:"fill"},
      {l:"subMat"},
      {l:"diag"},
      {l:"listToMat"},
      {l:"matToList"}
    ]},
    {l:"Calculation", s:[
      {l:"dim"},
      {l:"det"},
      {l:"norm"},
      {l:"rank", sep:true},
      {l:"ref"},
      {l:"rref", sep:true},
      {l:"eigVl"},
      {l:"eigVc", sep:true},
      {l:"LU"},
      {l:"QR"}
    ]},
    {l:"Row&Column", inferred:true, s:[
      {l:"swap"},
      {l:"mRow"},
      {l:"mRowAdd"},
      {l:"rowAdd"},
      {l:"rowDim"},
      {l:"rowNorm"},
      {l:"colDim"},
      {l:"colNorm"}
    ]}
  ]},
  {l:"Vector", s:[
    {l:"augment"},
    {l:"fill"},
    {l:"dim"},
    {l:"unitV", sep:true},
    {l:"angle"},
    {l:"norm", sep:true},
    {l:"crossP"},
    {l:"dotP", sep:true},
    {l:"toRect"},
    {l:"toPol"},
    {l:"toSph"},
    {l:"toCyl"}
  ]},
  {l:"Equation/Inequality", s:[
    {l:"solve"},
    {l:"dSolve", sep:true},
    {l:"rewrite"},
    {l:"exchange"},
    {l:"eliminate"},
    {l:"absExpand"},
    {l:"andConnect", sep:true},
    {l:"getRight"},
    {l:"getLeft", sep:true},
    {l:"Logic", inferred:true, s:[
      {l:"and"},
      {l:"or"},
      {l:"xor"},
      {l:"not"}
    ]}
  ]},
  {l:"Assistant", s:[
    {l:"arrange"},
    {l:"replace"},
    {l:"invert"},
    {l:"apply"}
  ]},
  {l:"Distribution/Inv. Dist", s:[
    {l:"Continuous", s:[
      {l:"normPDf"},
      {l:"normCDf"},
      {l:"tPDf"},
      {l:"tCDf"},
      {l:"chiPDf"},
      {l:"chiCDf"},
      {l:"fPDf"},
      {l:"fCDf"}
    ]},
    {l:"Discrete", s:[
      {l:"binomialPDf"},
      {l:"binomialCDf"},
      {l:"poissonPDf"},
      {l:"poissonCDf"},
      {l:"geoPDf"},
      {l:"geoCDf"},
      {l:"hypergeoPDf"},
      {l:"hypergeoCDf"}
    ]},
    {l:"Inverse", s:[
      {l:"invNormCDf"},
      {l:"invTCDf"},
      {l:"invChiCDf"},
      {l:"invFCDf"},
      {l:"invBinomialCDf"},
      {l:"invPoissonCDf"},
      {l:"invGeoCDf"},
      {l:"invHypergeoCDf"}
    ]}
  ]},
  {l:"Financial", inferred:true, s:[ {l:"simpInt"}, {l:"simpFV"}, {l:"cmpdFV"}, {l:"cmpdIR"}, {l:"cmpdN"}, {l:"cmpdPmt"}, {l:"cmpdPV"}, {l:"cashIRR"}, {l:"cashNFV"}, {l:"cashNPV"}, {l:"cashPBP"}, {l:"amortBal"}, {l:"amortInt"}, {l:"amortPrn"}, {l:"amortSumInt"}, {l:"amortSumPrn"}, {l:"convEff"}, {l:"convNom"}, {l:"priceCost"}, {l:"priceSell"}, {l:"priceMargin"}, {l:"dayCount"}, {l:"bondPriceDate"}, {l:"bondPriceTerm"}, {l:"bondYieldDate"}, {l:"bondYieldTerm"} ]},
  {l:"Define"}
];

