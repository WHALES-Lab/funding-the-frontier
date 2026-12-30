from enum import Enum


class PredictionEntityLevel(Enum):
    PAPER_L1 = "L1"
    PATENT_DIRECT_IMPACT_L2 = "L2"
    CLINICAL_TRIAL_DIRECT_IMPACT_L3 = "L3"
    POLICY_L1 = "L1"


class ImpactType(Enum):
    DIRECT_IMPACT = "direct_impact"
    INDIRECT_IMPACT_FOLDED = "indirect_impact_folded"


class EntityType(Enum):
    PAPER = "paper"
    PATENT = "patent"
    CLINICAL_TRIAL = "clinical_trial"
    POLICY = "policy"
    NEWSFEED = "newsfeed"


global_impact_type_list = [
    {
        "impact_type": ImpactType.DIRECT_IMPACT.value,
        "impact_name_list": [
            EntityType.PAPER.value,
            EntityType.PATENT.value,
            EntityType.CLINICAL_TRIAL.value,
        ],
    },
    {
        "impact_type": ImpactType.INDIRECT_IMPACT_FOLDED.value,
        "impact_name_list": [
            EntityType.PATENT.value,
            EntityType.CLINICAL_TRIAL.value,
            EntityType.POLICY.value,
            EntityType.NEWSFEED.value,
        ],
    },
]

global_sub_institute = [
    {
        "funderGridID": "grid.214431.1",
        "funderName": "National Institute on Deafness and Other Communication Disorders",
    },
    {
        "funderGridID": "grid.279885.9",
        "funderName": "National Heart Lung and Blood Institute",
    },
    {"funderGridID": "grid.280030.9", "funderName": "National Eye Institute"},
    {
        "funderGridID": "grid.280128.1",
        "funderName": "National Human Genome Research Institute",
    },
    {
        "funderGridID": "grid.280285.5",
        "funderName": "United States National Library of Medicine",
    },
    {
        "funderGridID": "grid.280347.a",
        "funderName": "National Institute of Biomedical Imaging and Bioengineering",
    },
    {
        "funderGridID": "grid.280655.c",
        "funderName": "National Center for Complementary and Integrative Health",
    },
    {
        "funderGridID": "grid.280664.e",
        "funderName": "National Institute of Environmental Health Sciences",
    },
    {
        "funderGridID": "grid.280738.6",
        "funderName": "National Institute of Nursing Research",
    },
    {
        "funderGridID": "grid.280785.0",
        "funderName": "National Institute of General Medical Sciences",
    },
    {
        "funderGridID": "grid.281076.a",
        "funderName": "National Institute on Minority Health and Health Disparities",
    },
    {
        "funderGridID": "grid.410305.3",
        "funderName": "National Institutes of Health Clinical Center",
    },
    {
        "funderGridID": "grid.416868.5",
        "funderName": "National Institute of Mental Health",
    },
    {
        "funderGridID": "grid.416870.c",
        "funderName": "National Institute of Neurological Disorders and Stroke",
    },
    {"funderGridID": "grid.419475.a", "funderName": "National Institute on Aging"},
    {
        "funderGridID": "grid.419633.a",
        "funderName": "National Institute of Dental and Craniofacial Research",
    },
    {
        "funderGridID": "grid.419635.c",
        "funderName": "National Institute of Diabetes and Digestive and Kidney Diseases",
    },
    {
        "funderGridID": "grid.419681.3",
        "funderName": "National Institute of Allergy and Infectious Diseases",
    },
    {
        "funderGridID": "grid.420085.b",
        "funderName": "National Institute on Alcohol Abuse and Alcoholism",
    },
    {
        "funderGridID": "grid.420086.8",
        "funderName": "National Institute of Arthritis and Musculoskeletal and Skin Diseases",
    },
    {
        "funderGridID": "grid.420089.7",
        "funderName": "Eunice Kennedy Shriver National Institute of Child Health and Human Development",
    },
    {"funderGridID": "grid.420090.f", "funderName": "National Institute on Drug Abuse"},
    {
        "funderGridID": "grid.429651.d",
        "funderName": "National Center for Advancing Translational Sciences",
    },
    {"funderGridID": "grid.453035.4", "funderName": "Fogarty International Center"},
    {"funderGridID": "grid.453125.4", "funderName": "Office of the Director"},
    {"funderGridID": "grid.48336.3a", "funderName": "National Cancer Institute"},
    {
        "funderGridID": "grid.410422.1",
        "funderName": "Center for Information Technology",
    },
    {"funderGridID": "grid.453876.b", "funderName": "Center for Scientific Review"},
]

grant_view_data_empty = {
    "funderBarChartData": [],
    "funderTimelineData": [],
    "fieldBarChartData": [],
    "fieldTimelineData": [],
    "scatterplotData": [],
}

pi_view_data_empty = {
    "genderDonutChartDataOuter": [{"Male": 0}, {"Female": 0}],
    "genderDonutChartDataInner": [{"Male": 0}, {"Female": 0}],
    "genderRadarChartData": [
        {
            "Male": [
                {
                    "avg_paper": 0.0,
                    "avg_patent": 0.0,
                    "avg_trial": 0.0,
                    "avg_paper_citation": 0.0,
                    "avg_patent_citation": 0.0,
                    "avg_p0licy_citation": 0.0,
                    "avg_trial_citation": 0.0,
                    "avg_news_citation": 0.0,
                }
            ],
            "Female": [
                {
                    "avg_paper": 0.0,
                    "avg_patent": 0.0,
                    "avg_trial": 0.0,
                    "avg_paper_citation": 0.0,
                    "avg_patent_citation": 0.0,
                    "avg_p0licy_citation": 0.0,
                    "avg_trial_citation": 0.0,
                    "avg_news_citation": 0.0,
                }
            ],
        }
    ],
    "careerAgeDonutChartDataOuter": [{"Senior": 0}, {"Middle": 0}, {"Junior": 0}],
    "careerAgeDonutChartDataInner": [{"Senior": 0}, {"Middle": 0}, {"Junior": 0}],
    "careerAgeRadarChartData": [
        {
            "Senior": [
                {
                    "avg_paper": 0.0,
                    "avg_patent": 0.0,
                    "avg_trial": 0.0,
                    "avg_paper_citation": 0.0,
                    "avg_patent_citation": 0.0,
                    "avg_p0licy_citation": 0.0,
                    "avg_trial_citation": 0.0,
                    "avg_news_citation": 0.0,
                }
            ],
            "Middle": [
                {
                    "avg_paper": 0.0,
                    "avg_patent": 0.0,
                    "avg_trial": 0.0,
                    "avg_paper_citation": 0.0,
                    "avg_patent_citation": 0.0,
                    "avg_p0licy_citation": 0.0,
                    "avg_trial_citation": 0.0,
                    "avg_news_citation": 0.0,
                }
            ],
            "Junior": [
                {
                    "avg_paper": 0.0,
                    "avg_patent": 0.0,
                    "avg_trial": 0.0,
                    "avg_paper_citation": 0.0,
                    "avg_patent_citation": 0.0,
                    "avg_p0licy_citation": 0.0,
                    "avg_trial_citation": 0.0,
                    "avg_news_citation": 0.0,
                }
            ],
        }
    ],
    "sciFieldBarChartData": [],
    "universityBarChartData": [],
    "scisciMetricAreaChartData": [],
}
