<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="nhb-ftf-frontend/src/assets/logo-navbar.svg" alt="Funding the Frontier" width="480"></a>
</p>

<h1 align="center">Visualising the impacts of science and science funding with <em>Funding the Frontier</em></h1>

<p align="center">
  <a href="https://arxiv.org/abs/2509.16323"><img src="https://img.shields.io/badge/arXiv-2509.16323-b31b1b" alt="arXiv 2509.16323"></a>
  <a href="https://www.nature.com/nathumbehav/"><img src="https://img.shields.io/badge/Journal-Nature%20Human%20Behaviour-B08968" alt="Nature Human Behaviour"></a>
  <a href="https://www.python.org/"><img src="https://img.shields.io/badge/Python-3.8-3776AB" alt="Python 3.8"></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18-149ECA" alt="React 18"></a>
</p>

<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="https://img.shields.io/badge/Try%20Live%20Demo-7F5539?style=for-the-badge" alt="Try live demo"></a>
  <a href="https://arxiv.org/abs/2509.16323"><img src="https://img.shields.io/badge/Read%20Paper-7F5539?style=for-the-badge" alt="Read paper"></a>
  <a href="https://www.youtube.com/watch?v=yx8qSWBh6aU"><img src="https://img.shields.io/badge/Watch%20Video-7F5539?style=for-the-badge" alt="Watch video"></a>
</p>

---

*Funding the Frontier* (FtF) is a visual analysis system for researchers, funders, policymakers, university leaders, and the public to analyze multidimensional impacts of funding and make informed investment decisions. Built on large-scale data, it maps the global funding landscape by linking research grants to their downstream impacts: publications, patents, policy documents, clinical trials, and newsfeeds.

FtF incorporates and illustrates diverse *impact metrics* and *predictive models* that characterize historical patterns and forward-looking signals. The system is publicly accessible at [fundingthefrontier.com](https://fundingthefrontier.com/).

---

## Overview

The system has six coordinated views:

- ***Query View*** - Filters grants by funding agency, start year, or funding amount to set the scope of all other views
- ***Grant View*** - Clusters the grants into bubbles by research area; the size shows the funding amount, and the position shows the topic similarity
- ***PI View*** - Shows the funded principal investigators, with their affiliations, research fields, and impact metrics
- ***Impact Type View*** - Compares each type of direct and broader impact with the global baseline
- ***Impact Landscape View*** - Places the grant topics in the center, surrounded by the topics of their impacts, and links them by citation flows
- ***Impact Entity View*** - Shows the details of the papers, patents, clinical trials, policy documents, and news behind a selected topic

<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="nhb-ftf-frontend/docs/images/system.png" alt="The Funding the Frontier system with its coordinated views" width="100%"></a>
</p>

<sub><span style="color: gray">The user interface of Funding the Frontier.</span></sub>

---

## Structure

The project consists of two parts:

| Folder | Purpose | Built with | How to run it |
|---|---|---|---|
| `nhb-ftf-backend` | Queries the data in BigQuery and calculates the results of each view | Python, Flask | [Backend README](nhb-ftf-backend/README.md) |
| `nhb-ftf-frontend` | Shows the interactive views in the browser | TypeScript, React, Redux, D3 | [Frontend README](nhb-ftf-frontend/README.md) |

## Getting Started

The data is private and not part of this repository, so running the code needs your own data. To try the system, use the live website at [fundingthefrontier.com](https://fundingthefrontier.com/).

Both parts are needed. Keep the two folders side by side:

```
funding-the-frontier/
├── LICENSE
├── README.md
├── nhb-ftf-backend/
└── nhb-ftf-frontend/
```

1. Set up and start the backend: see the [backend README](nhb-ftf-backend/README.md).
2. Set up and start the frontend: see the [frontend README](nhb-ftf-frontend/README.md).
3. Open [http://localhost:3000](http://localhost:3000).

---

## Data Sources

- **Dimensions** - Global grants, publications, patents, clinical trials, the citation links between them, and information about principal investigators
- **Overton** - Global policy documents and the papers they cite
- **Altmetric** - Public engagement with science through news coverage
- **SciSciNet** - Paper- and researcher-level metrics, from an open data lake for the science of science

The data is not part of this repository. SciSciNet is publicly available at [doi.org/10.6084/m9.figshare.c.6076908](https://doi.org/10.6084/m9.figshare.c.6076908). For the raw Dimensions and Altmetric data, contact Digital Science; free access to Dimensions for non-commercial research can be requested at [dimensions.ai/scientometric-research](https://www.dimensions.ai/scientometric-research/). Overton data is available from Open Policy Ltd.

---

## Citation

If you use *Funding the Frontier* in your research, please cite:

```bibtex
@article{wang2027fundingthefrontier,
  title   = {Visualising the impacts of science and science funding
             with {Funding the Frontier}},
  author  = {Wang, Yifang and Qian, Yifan and Qi, Xiaoyu and Yin, Yian and
             Dang, Shengqi and Qian, Ziqing and Jones, Benjamin F. and
             Cao, Nan and Wang, Dashun},
  journal = {Nature Human Behaviour},
  year    = {2027}
}
```

---

## License

*Funding the Frontier* is released under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0). You may use, change and share the code. If you share a changed version, or let others use it over a network, you must offer them its source code under the same license.

---

<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="nhb-ftf-frontend/docs/images/banner.jpg" alt="Every grant leaves a trail. Follow it to real-world impact. Access the system." width="100%"></a>
</p>

<p align="center">
  <img src="nhb-ftf-frontend/docs/images/affiliations.png" alt="Northwestern University, Florida State University, Cornell University, National Bureau of Economic Research, Tongji University" width="100%">
</p>
