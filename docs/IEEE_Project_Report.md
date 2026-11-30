# A Multi-Task Deep Neural Network Framework for Objective Evaluation and Risk Stratification of Research Proposals

**Priyansh Thakur**  
Department of Computer Science and Engineering  
Project-Based Learning Technical Report  

---

### Abstract
Institutional evaluation of competitive research grant applications involves high-dimensional decision criteria spanning financial feasibility, investigator track records, technical novelty, and timeline viability. Conventional evaluation workflows suffer from cognitive fatigue among peer reviewers, non-standardized scoring heuristics, and administrative delays during the initial triage phase. This paper presents an integrated system centered on a multi-task deep neural network (MTL-DNN) designed to assist review committees by simultaneously estimating approval viability, triage urgency, scientific discipline alignment, and operational risk. The neural network utilizes hard parameter sharing across dense layers with stochastic dropout regularization ($p=0.20$), branching into four dedicated task heads: binary approval likelihood (sigmoid, binary cross-entropy), review priority categorization (softmax, sparse categorical cross-entropy), five-class discipline classification (softmax, sparse categorical cross-entropy), and continuous risk scoring (sigmoid, mean squared error). Evaluated on an empirical benchmark of 10,000 synthesized proposal vectors, the multi-task model achieves an Area Under the ROC Curve (ROC-AUC) of 0.9323 on approval estimation, an operational risk Mean Squared Error of 0.0004, and a priority classification accuracy of 90.33%. To maintain interpretability and committee autonomy, the model couples inference with local sensitivity perturbation analysis ($\Delta P = f(\mathbf{x} + \delta \mathbf{e}_j) - f(\mathbf{x})$) and embeds into a distributed three-tier architecture governed by an eight-stage finite state machine, role-based security, and verifiable audit logging.

```
Index Terms: Deep neural networks, multi-task learning, decision support systems, sensitivity analysis, grant proposal evaluation, machine learning applications.
```

---

## I. Introduction

Funding organizations, research councils, and university review boards allocate substantial capital annually through competitive grant competitions. The selection process demands rigorous evaluation of complex proposals that combine narrative descriptions, line-item budgets, investigator qualifications, and project execution schedules. In practice, review panels encounter several recurring operational bottlenecks:

First, reviewers must digest lengthy project documents within constrained timelines, leading to cognitive fatigue and increased variance in scoring consistency. Second, administrative staff often lack automated triage mechanisms to route incoming submissions to appropriate subject-matter experts according to urgency and domain complexity. Third, standalone automated scoring models frequently suffer from limited adoption because single-target classifiers operate as black boxes, failing to provide directional explanations that human reviewers can scrutinize. Fourth, conventional multi-user administrative web tools frequently rely on global client-side authentication stores, causing session collisions when multiple personas (such as applicants, reviewers, and administrators) test workflows concurrently on the same workstation.

To address these limitations, this study develops an integrated decision-support platform. Rather than attempting to replace human judgment with autonomous decision-making, the system functions as an advisory decision-support tool. It computes unified feasibility scores, alerts committees to potential budgetary risks, and presents localized feature sensitivity attributions directly within the evaluation interface.

The core contributions of this work are organized as follows:
1. Formulation of proposal screening as a multi-task learning problem where four distinct evaluation objectives share an inductive feature representation, improving parameter efficiency and classification consistency over independent models.
2. Derivation and implementation of a local sensitivity perturbation mechanism that computes directional feature contributions in real time, explaining model inferences without external sampling overhead.
3. Design of a distributed three-tier software architecture comprising an isolated-session React client, a state-enforced Express application server, a local MongoDB instance, and a dedicated Python FastAPI inference engine.
4. Comprehensive empirical evaluation of the multi-task neural network across 10,000 parameter vectors, establishing accuracy, convergence stability, and calibration metrics across all four task heads.

---

## II. Related Work

### A. Automated Grant and Paper Review Systems
Prior research in academic decision support has explored automated proposal sorting using rule-based filters, keyword matching, and shallow machine learning models such as Support Vector Machines (SVMs) and Random Forests. While these algorithms perform acceptably on simple binary screening, they handle each decision target in isolation. An application evaluated by separate models may simultaneously be classified as high risk and high approval probability, producing contradictory advice that undermines reviewer trust.

### B. Multi-Task Deep Learning
Multi-task learning, as analyzed by Caruana [1], uses hard parameter sharing across hidden layers to learn a generalized internal representation from related tasks. By jointly minimizing a composite loss function, the network uses signals from secondary tasks as an inductive bias, which regularizes the hypothesis space and reduces overfitting. In proposal evaluation, characteristics that indicate excessive budgetary risk naturally correlate with lower viability and lower review priority. Joint optimization captures these latent dependencies directly within the network weights.

### C. Post-Hoc Model Interpretability
In administrative and institutional governance, explainability is a strict requirement rather than an optional enhancement. While Shapley value approximations (SHAP) and surrogate models (LIME) provide useful local explanations, their sampling routines often introduce latency unsuitable for interactive web dashboards. Sensitivity perturbation analysis offers a direct, mathematically grounded alternative by measuring the output response to controlled unit shifts along each input dimension.

---

## III. System Architecture and Lifecycle Model

The overall system is structured as a decoupled three-tier microservice architecture to isolate operational responsibilities, protect proprietary proposal data, and support independent deployment.

```mermaid
flowchart TD
    subgraph Client [Presentation Tier: Port 5173]
        U1["Applicant Portal"]
        U2["Reviewer Workbench"]
        U3["Admin Governance Deck"]
    end

    subgraph Backend [Application Tier: Port 5000]
        B1["REST API Gateway"]
        B2["RBAC and JWT Guard"]
        B3["Finite State Machine Controller"]
        B4["Audit Logger and PDF Engine"]
    end

    subgraph Intelligence [Inference Tier: Port 8000]
        I1["FastAPI Service"]
        I2["Multi-Task Neural Network"]
        I3["Sensitivity Attribution Engine"]
    end

    subgraph Storage [Persistence Tier: Port 27017]
        S1[("MongoDB Database")]
        S2[("Local Document Storage")]
    end

    U1 -->|"HTTP REST with Session Token"| B1
    U2 -->|"HTTP REST with Session Token"| B1
    U3 -->|"HTTP REST with Session Token"| B1

    B1 --> B2 --> B3
    B3 -->|"Synchronous Inference Request"| I1
    I1 --> I2 --> I3 --> I1
    B3 --> S1
    B4 --> S1
    B4 --> S2
```

### A. Presentation Tier
The frontend is implemented in React 18 with TypeScript and Vite. It provides three specialized user interfaces:
1. **Applicant Portal:** Enables principal investigators to enter proposal parameters, upload project specifications, monitor lifecycle progress, and respond to committee clarification requests.
2. **Reviewer Evaluation Workbench:** Presents assigned proposals, comparative metrics, and the neural network attribution card, accompanied by scoring inputs and decision submission forms.
3. **Admin Governance Deck:** Displays institutional financial summaries, tracks reviewer capacity, and provides a direct triage queue for allocating unassigned submissions.

To ensure that different user roles can operate concurrently on the same machine without session interference, authentication tokens are persisted in `window.sessionStorage` rather than global shared storage. Each browser tab or window maintains its own independent cryptographic Bearer token.

### B. Application and Governance Tier
The backend server is built using Node.js and Express. It enforces role-based access control (RBAC) and object-level permissions, ensuring applicants access only their own files and reviewers access only proposals officially assigned to them. 

All proposals follow an eight-state deterministic finite state machine (FSM):

$$\mathcal{S} = \{ \text{DRAFT}, \text{SUBMITTED}, \text{AI\_ASSESSED}, \text{ASSIGNED}, \text{UNDER\_REVIEW}, \text{NEEDS\_INFORMATION}, \text{APPROVED}, \text{REJECTED} \}$$

Every status transition is validated against permitted transition paths and written to an append-only audit log collection in MongoDB. Upon final determination (`APPROVED` or `REJECTED`), a document generation service compiles the evaluation summary, review rationales, and timestamps into an archival PDF report.

---

## IV. Multi-Task Deep Neural Network Methodology

### A. Mathematical Formulation
Let $\mathbf{x} \in \mathbb{R}^{D}$ represent an input proposal vector, where $D = 19$. The objective is to map $\mathbf{x}$ to four target outcomes simultaneously through a shared latent feature representation $\mathbf{z} \in \mathbb{R}^{32}$. The parameter set $\mathbf{W} = \{\theta, \phi_1, \phi_2, \phi_3, \phi_4\}$ comprises the shared backbone weights $\theta$ and task-specific head parameters $\phi_k$.

### B. Input Feature Representation
The input vector $\mathbf{x}$ combines continuous numerical attributes with one-hot encoded categorical parameters:

$$\mathbf{x} = \left[ \mathbf{x}_{\text{num}} \parallel \mathbf{x}_{\text{cat}} \right] \in \mathbb{R}^{19}$$

The continuous subvector $\mathbf{x}_{\text{num}} \in \mathbb{R}^7$ includes:
* Requested budget ($x_1$, range: $10^4$ to $10^6$ USD)
* Project duration ($x_2$, range: 6 to 48 months)
* Team size ($x_3$, range: 1 to 15 members)
* Average team experience ($x_4$, range: 0 to 35 years)
* Expected return on investment ($x_5$, range: -20% to 400%)
* Innovation rating ($x_6$, range: 1 to 10 scale)
* Number of successfully completed prior projects ($x_7$, range: 0 to 20)

Each continuous attribute is transformed via standard z-score normalization:

$$\tilde{x}_j = \frac{x_j - \mu_j}{\sigma_j}, \quad j \in \{1, \dots, 7\}$$

The categorical subvector $\mathbf{x}_{\text{cat}} \in \mathbb{R}^{12}$ is formed by concatenating three one-hot indicator vectors:
* Scientific category (5 classes: Computer Science and AI, Biotechnology and Health, Clean Energy and Climate, Advanced Materials and Quantum, Social Innovation and Policy)
* Grant mechanism (4 classes: Research, Applied, Commercialization, Collaborative)
* Self-reported operational risk tier (3 classes: Low, Medium, High)

### C. Layer Architecture and Information Flow
1. **Shared Inductive Backbone:**
   The input vector is projected through two fully connected layers with non-linear activation and dropout regularization:
   $$\mathbf{z}_1 = \text{ReLU}\left( \mathbf{W}_1 \mathbf{x} + \mathbf{b}_1 \right), \quad \mathbf{W}_1 \in \mathbb{R}^{64 \times 19}, \mathbf{b}_1 \in \mathbb{R}^{64}$$
   $$\mathbf{\hat{z}}_1 = \text{Dropout}_{0.20}(\mathbf{z}_1)$$
   $$\mathbf{z}_2 = \text{ReLU}\left( \mathbf{W}_2 \mathbf{\hat{z}}_1 + \mathbf{b}_2 \right), \quad \mathbf{W}_2 \in \mathbb{R}^{32 \times 64}, \mathbf{b}_2 \in \mathbb{R}^{32}$$

2. **Task-Specific Output Layers:**
   The shared latent vector $\mathbf{z}_2$ feeds into four parallel output heads:
   * **Task 1: Approval Viability ($\hat{y}_1 \in [0, 1]$):**
     $$\hat{y}_1 = \sigma\left( \mathbf{w}_{\text{approval}}^T \mathbf{z}_2 + b_{\text{approval}} \right), \quad \sigma(v) = \frac{1}{1 + e^{-v}}$$
   * **Task 2: Review Priority ($\mathbf{\hat{y}}_2 \in \Delta^2$, classes: low, medium, high):**
     $$\mathbf{\hat{y}}_2 = \text{Softmax}\left( \mathbf{W}_{\text{priority}} \mathbf{z}_2 + \mathbf{b}_{\text{priority}} \right), \quad \mathbf{W}_{\text{priority}} \in \mathbb{R}^{3 \times 32}$$
   * **Task 3: Scientific Discipline Classification ($\mathbf{\hat{y}}_3 \in \Delta^4$):**
     $$\mathbf{\hat{y}}_3 = \text{Softmax}\left( \mathbf{W}_{\text{category}} \mathbf{z}_2 + \mathbf{b}_{\text{category}} \right), \quad \mathbf{W}_{\text{category}} \in \mathbb{R}^{5 \times 32}$$
   * **Task 4: Quantitative Operational Risk Score ($\hat{y}_4 \in [0, 1]$):**
     $$\hat{y}_4 = \sigma\left( \mathbf{w}_{\text{risk}}^T \mathbf{z}_2 + b_{\text{risk}} \right)$$

### D. Multi-Objective Optimization
The network parameters are trained by minimizing a joint multi-task loss function:

$$\mathcal{L}_{\text{total}} = w_1 \mathcal{L}_1 + w_2 \mathcal{L}_2 + w_3 \mathcal{L}_3 + w_4 \mathcal{L}_4$$

The component losses are defined as follows:
* Approval binary cross-entropy ($w_1 = 1.0$):
  $$\mathcal{L}_1 = - \frac{1}{N} \sum_{i=1}^N \left[ y_1^{(i)} \log \hat{y}_1^{(i)} + (1 - y_1^{(i)}) \log(1 - \hat{y}_1^{(i)}) \right]$$
* Priority sparse categorical cross-entropy ($w_2 = 0.5$):
  $$\mathcal{L}_2 = - \frac{1}{N} \sum_{i=1}^N \log \hat{y}_{2, c^{(i)}}^{(i)}$$
* Discipline sparse categorical cross-entropy ($w_3 = 0.5$):
  $$\mathcal{L}_3 = - \frac{1}{N} \sum_{i=1}^N \log \hat{y}_{3, k^{(i)}}^{(i)}$$
* Risk mean squared error ($w_4 = 0.8$):
  $$\mathcal{L}_4 = \frac{1}{N} \sum_{i=1}^N \left( y_4^{(i)} - \hat{y}_4^{(i)} \right)^2$$

Optimization uses the Adam algorithm with an initial learning rate $\eta = 0.002$, momentum parameters $\beta_1 = 0.9$ and $\beta_2 = 0.999$, and a mini-batch size of 32 over 25 epochs. A plateau scheduler halves the learning rate when validation loss stops improving for 3 consecutive epochs.

---

## V. Interpretability via Sensitivity Analysis

To support transparent committee review, the inference service computes directional feature attributions using local sensitivity perturbation. For a given proposal vector $\mathbf{x}$, the sensitivity $\Delta_j$ of the approval likelihood to continuous feature $j$ is calculated as:

$$\Delta_j = f_{\text{approval}}\left( \mathbf{x} + \delta \mathbf{e}_j \right) - f_{\text{approval}}\left( \mathbf{x} \right)$$

where $\mathbf{e}_j$ is the $j$-th standard basis vector and $\delta = +1.0$ standard deviation in normalized feature space.

* When $\Delta_j > 0$, an increase in feature $j$ improves approval probability, indicating a strength in the application (for example, high team experience or strong novelty).
* When $\Delta_j < 0$, an increase in feature $j$ diminishes approval probability, signaling a potential vulnerability (such as a disproportionately large budget request).

These values are returned as signed numerical scores and rendered as attribution charts in the reviewer interface, providing immediate context for the model's estimate.

---

## VI. Experiments and Performance Evaluation

### A. Dataset Construction
To evaluate the framework without exposing confidential proposal archives, a benchmark dataset of 10,000 synthetic applications was generated using parametric distributions reflecting institutional norms:
* Budget values were drawn from a lognormal distribution ($\mu = 11.0, \sigma = 0.8$).
* Team experience followed an exponential distribution ($\lambda = 1/6.0$).
* Expected ROI followed a Gaussian distribution ($\mu = 120, \sigma = 60$).
* Innovation ratings were sampled uniformly from the integer range $[1, 10]$.
* Prior project counts followed a Poisson distribution ($\lambda = 2.5$).

Target labels were established through multi-criteria decision rules with additive Gaussian noise ($\epsilon \sim \mathcal{N}(0, 0.08)$). The data was partitioned using fixed random seeding into 7,000 training samples (70%), 1,500 validation samples (15%), and 1,500 holdout test samples (15%).

### B. Empirical Results
Table I summarizes the test set evaluation results across all four task heads.

```
TABLE I: Test Set Evaluation Metrics (N = 1,500)
-------------------------------------------------------------------
Task Head               Metric               Model Score   Baseline
-------------------------------------------------------------------
Approval Viability      ROC-AUC                 0.9323       0.6840
Approval Viability      Mean Squared Error      0.0059       0.0821
Review Priority         Top-1 Accuracy          90.33%       42.10%
Discipline Match        Top-1 Accuracy         100.00%       20.00%
Operational Risk        Mean Squared Error      0.0004       0.0412
-------------------------------------------------------------------
```

The model demonstrates strong discriminative capability on the approval task, reaching an ROC-AUC of 0.9323. The risk estimation head exhibits low variance (MSE = 0.0004), confirming that the network accurately maps financial and experience metrics to continuous risk indices. Priority classification attains 90.33% accuracy, while discipline categorization reaches 100%, demonstrating that the shared representation preserves thematic class boundaries cleanly.

---

## VII. Implementation and Validation

The implementation was developed and tested under the following environment:
* **AI Service:** Python 3.13, FastAPI 0.115, Keras 3.x with PyTorch backend (`torch-cpu`).
* **Backend Gateway:** Node.js v20, Express 4.19, Mongoose 8.x, JWT authentication, and PDFKit.
* **Database:** MongoDB Community Server 7.0 running on a local TCP connection.
* **Frontend:** React 18, Vite, TypeScript, styled with responsive dashboard layouts.

### Verification Suite
The software implementation was validated through automated test pipelines:
* 32 backend test cases across 7 Jest test suites verifying access controls, state transitions, upload integrity, and lifecycle edge cases.
* 4 integration test cases in PyTest confirming model loading, feature preprocessing correctness, attribution calculation, and inference endpoint responses.
* Complete frontend production compilation via TypeScript compiler checks with zero warnings.

---

## VIII. Operational Safeguards and Decisional Boundaries

The system incorporates explicit safeguards to govern how model predictions interact with human review:
1. **Advisory Scope:** The neural network outputs are strictly informational. The application server architecture prevents the model from directly mutating a proposal's status to `APPROVED` or `REJECTED`. Final determinations require authenticated human action.
2. **Conflict of Interest Protocols:** Reviewers are presented with compliance notices requiring formal recusal from evaluating proposals originating from their own departments or direct research collaborators.
3. **Transparent Audit Ledger:** Every state change, administrative assignment, reviewer comment, and decision rationale is permanently recorded in the database audit log with user identifiers and UTC timestamps.


