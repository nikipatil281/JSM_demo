import pandas as pd
import numpy as np
from sklearn.decomposition import PCA
from sklearn.linear_model import LinearRegression


def normalize_perceptual_df(perc_df: pd.DataFrame, pref_df: pd.DataFrame) -> pd.DataFrame:
    """Accept either brands-as-rows or attributes-as-rows perceptual inputs."""
    pref_brands = set(pref_df.columns[1:].tolist())

    row_labels = set(perc_df.iloc[:, 0].astype(str).tolist())
    col_labels = set(perc_df.columns[1:].tolist())

    row_overlap = len(row_labels & pref_brands)
    col_overlap = len(col_labels & pref_brands)

    if row_overlap >= col_overlap:
        normalized = perc_df.copy()
    else:
        transposed = perc_df.set_index(perc_df.columns[0]).transpose().reset_index()
        transposed = transposed.rename(columns={"index": "Brand"})
        normalized = transposed

    normalized = normalized.rename(columns={normalized.columns[0]: "Brand"})

    for column in normalized.columns[1:]:
        normalized[column] = pd.to_numeric(normalized[column], errors="coerce")

    normalized = normalized.dropna(axis=0, how="all", subset=normalized.columns[1:])

    if normalized.shape[0] < 2 or normalized.shape[1] < 3:
        raise ValueError(
            "Perceptual CSV must contain at least two brands and at least two numeric attributes."
        )

    return normalized

def calculate_insights(brand_coords, loadings, respondent_coords, brands, attributes):
    b_insights = []
    a_insights = []
    r_insights = []
    
    a_lengths = np.linalg.norm(loadings, axis=1) if len(loadings) > 0 else []
    max_a_len = np.max(a_lengths) if len(a_lengths) > 0 and np.max(a_lengths) > 0 else 1
    
    for i, a in enumerate(attributes):
        imp = a_lengths[i] / max_a_len if i < len(a_lengths) else 0
        if imp > 0.8:
            meaning = "This is a massive market differentiator. Brands positioned far along this arrow are heavily defined by this trait, while those on the opposite side are severely lacking it."
        elif imp > 0.4:
            meaning = "This attribute moderately separates competitors. It's important, but doesn't completely define the market landscape on its own."
        else:
            meaning = "This trait does not pull brands apart significantly. Most brands perform similarly on this attribute, meaning it's likely a standard industry expectation rather than a unique selling point."
            
        a_insights.append(f"<b>What this arrow means:</b><br>{meaning}")
        
    all_dists = []
    for i in range(len(brands)):
        for j in range(i+1, len(brands)):
            all_dists.append(np.linalg.norm(brand_coords[i] - brand_coords[j]))
            
    avg_dist = np.mean(all_dists) if all_dists else 1
    
    for i, b in enumerate(brands):
        distances = []
        for j, other_b in enumerate(brands):
            if i != j:
                dist = np.linalg.norm(brand_coords[i] - brand_coords[j])
                distances.append((dist, other_b))
        
        closest_comp = "None"
        min_dist = float('inf')
        if distances:
            distances.sort(key=lambda x: x[0])
            min_dist = distances[0][0]
            closest_comp = distances[0][1]
            
        b_norm = np.linalg.norm(brand_coords[i])
        b_vec = brand_coords[i] / b_norm if b_norm > 0 else np.zeros(brand_coords[i].shape)
        
        cos_sims = []
        for j, a in enumerate(attributes):
            a_norm = np.linalg.norm(loadings[j])
            a_vec = loadings[j] / a_norm if a_norm > 0 else np.zeros(loadings[j].shape)
            cos_sim = np.dot(b_vec, a_vec)
            cos_sims.append((cos_sim, a))
            
        cos_sims.sort(key=lambda x: x[0], reverse=True)
        top_attrs = [x[1] for x in cos_sims if x[0] > 0.5]
        
        strongest_attr = cos_sims[0][1] if cos_sims else "None"
        weakest_attr = cos_sims[-1][1] if cos_sims else "None"
        
        insight_parts = []
        insight_parts.append(f"<b>Key Strengths:</b> Heavily associated with <b>'{strongest_attr}'</b>.<br><b>Weaknesses:</b> Significantly lacks <b>'{weakest_attr}'</b>.")
        
        if len(top_attrs) >= 2:
            insight_parts.append(f"<b>Market Positioning:</b> It sits solidly between <b>'{top_attrs[0]}'</b> and <b>'{top_attrs[1]}'</b>.<br>This natively signifies that it has successfully blended these two distinct market identities together.")
        elif len(top_attrs) == 1:
            insight_parts.append(f"<b>Market Positioning:</b> It strictly orbits the <b>'{top_attrs[0]}'</b> direction.<br>This isolates that specific attribute as its absolute core identity.")
        else:
            insight_parts.append(f"<b>Market Positioning:</b> It sits near the central origin of the map.<br>Meaning it is fundamentally a 'middle-of-the-road' product without a highly extreme polarizing identity.")
            
        if min_dist > avg_dist * 1.5:
            insight_parts.append(f"<b>Competitive Landscape:</b> The brand completely dominates this specific quadrant.<br>There are absolutely no direct competitors anywhere near it in this space! It excels here alone.")
        else:
            insight_parts.append(f"<b>Competitive Landscape:</b> Its closest market rival is <b>'{closest_comp}'</b>.<br>It shares this immediate spatial territory and is fighting directly against them for the exact same target audience.")
            
        b_insights.append("<br><br>".join(insight_parts))
        
    for i, r in enumerate(respondent_coords):
        r_norm = np.linalg.norm(r)
        r_vec = r / r_norm if r_norm > 0 else np.zeros(r.shape)
        
        cos_sims = []
        for j, a in enumerate(attributes):
            a_norm = np.linalg.norm(loadings[j])
            a_vec = loadings[j] / a_norm if a_norm > 0 else np.zeros(loadings[j].shape)
            cos_sim = np.dot(r_vec, a_vec)
            cos_sims.append((cos_sim, a))
        
        cos_sims.sort(key=lambda x: x[0], reverse=True)
        top_driver = cos_sims[0][1] if cos_sims else "None"
        
        dot_prods = []
        for j, b in enumerate(brands):
            dp = np.dot(r, brand_coords[j])
            dot_prods.append((dp, b))
            
        dot_prods.sort(key=lambda x: x[0], reverse=True)
        ideal_brand = dot_prods[0][1] if dot_prods else "None"
        
        r_insights.append(f"<b>What this purchasing vector means:</b><br>Looking at this specific line indicates the consumer's primary purchasing driver originates from heavily weighting <b>{top_driver}</b>.<br><br>Based on where all the brands are currently positioned on the map algorithmically,<br>they are overwhelmingly leaning to purchase <b>{ideal_brand}</b> over anything else.")

    return b_insights, a_insights, r_insights


def pad_components(values: np.ndarray, width: int = 3) -> np.ndarray:
    if values.shape[1] >= width:
        return values

    pad_width = width - values.shape[1]
    return np.pad(values, ((0, 0), (0, pad_width)), mode="constant")


def build_projection(
    X: np.ndarray,
    pref_df: pd.DataFrame,
    brands,
    attributes,
    target_dims: int,
):
    n_comp = min(target_dims, X.shape[0], X.shape[1])

    X_mean = X - np.mean(X, axis=0)
    pca = PCA(n_components=n_comp)
    brand_coords = pad_components(pca.fit_transform(X_mean))
    loadings = pad_components(pca.components_.T * np.sqrt(pca.explained_variance_))

    pref_brands = pref_df.columns[1:].tolist()
    resps = pref_df.iloc[:, 0].values
    pref_scores = pref_df.iloc[:, 1:].values

    X_reg = np.zeros((len(pref_brands), 3))
    brand_list = list(brands)

    for i, p_brand in enumerate(pref_brands):
        if p_brand in brand_list:
            idx = brand_list.index(p_brand)
            X_reg[i] = brand_coords[idx]
        elif i < len(brand_coords):
            X_reg[i] = brand_coords[i]

    respondent_vectors = []
    resp_coords_for_calc = []

    for i in range(len(resps)):
        y = pref_scores[i]
        valid_idx = ~np.isnan(y)
        if sum(valid_idx) > 2:
            reg = LinearRegression().fit(X_reg[valid_idx], y[valid_idx])
            coords = [float(reg.coef_[0]), float(reg.coef_[1]), float(reg.coef_[2])]
            respondent_vectors.append({
                "id": str(resps[i]),
                "dim1": coords[0],
                "dim2": coords[1],
                "dim3": coords[2],
            })
            resp_coords_for_calc.append(coords)

    b_ins, a_ins, r_ins = calculate_insights(
        brand_coords,
        loadings,
        np.array(resp_coords_for_calc),
        brands,
        attributes,
    )

    var_exp = pca.explained_variance_ratio_.tolist()
    while len(var_exp) < 3:
        var_exp.append(0.0)

    pca_components = [
        {
            "name": f"PC{i + 1}",
            "terms": [
                {
                    "attribute": str(attributes[j]),
                    "coefficient": float(pca.components_[i, j]),
                }
                for j in range(len(attributes))
            ],
        }
        for i in range(n_comp)
    ]

    return {
        "brands": [
            {
                "name": str(brands[i]),
                "dim1": float(brand_coords[i, 0]),
                "dim2": float(brand_coords[i, 1]),
                "dim3": float(brand_coords[i, 2]),
                "insight": b_ins[i],
            }
            for i in range(len(brands))
        ],
        "attributes": [
            {
                "name": str(attributes[i]),
                "dim1": float(loadings[i, 0]),
                "dim2": float(loadings[i, 1]),
                "dim3": float(loadings[i, 2]),
                "insight": a_ins[i],
            }
            for i in range(len(attributes))
        ],
        "respondents": [
            {
                "id": respondent_vectors[i]["id"],
                "dim1": respondent_vectors[i]["dim1"],
                "dim2": respondent_vectors[i]["dim2"],
                "dim3": respondent_vectors[i]["dim3"],
                "insight": r_ins[i],
            }
            for i in range(len(respondent_vectors))
        ],
        "variance_explained": var_exp,
        "pca_components": pca_components,
    }

def process_jsm(perc_df: pd.DataFrame, pref_df: pd.DataFrame):
    perc_df = normalize_perceptual_df(perc_df, pref_df)

    brands = perc_df.iloc[:, 0].values
    X = perc_df.iloc[:, 1:].values
    attributes = perc_df.columns[1:].tolist()
    projection_2d = build_projection(X, pref_df, brands, attributes, target_dims=2)
    projection_3d = build_projection(X, pref_df, brands, attributes, target_dims=3)

    raw_perc = []
    for i in range(len(brands)):
        scores = X[i].tolist()
        raw_perc.append({
            "brand": str(brands[i]),
            "scores": [float(s) for s in scores]
        })

    # Synthesize Conjoint Categorical Data from Continuous Rankings
    bundle_data = []
    for i in range(len(perc_df)):
        brand_name = perc_df.iloc[i, 0]
        row = {"Profile": brand_name}
        for attr in attributes:
            val = perc_df.loc[i, attr]
            if val >= 8: lvl = "High"
            elif val >= 5: lvl = "Medium"
            else: lvl = "Low"
            row[attr] = lvl
        bundle_data.append(row)
        
    synthetic_profiles_df = pd.DataFrame(bundle_data)
    
    try:
        from conjoint_engine import process_conjoint
    except ModuleNotFoundError:
        from backend.conjoint_engine import process_conjoint
    conjoint_results = process_conjoint(synthetic_profiles_df, pref_df)

    return {
        "brands": projection_3d["brands"],
        "attributes": projection_3d["attributes"],
        "respondents": projection_3d["respondents"],
        "variance_explained": projection_3d["variance_explained"],
        "projections": {
            "2d": projection_2d,
            "3d": projection_3d,
        },
        "raw_perceptual": raw_perc,
        "attribute_names": attributes,
        "conjoint_insights": conjoint_results
    }
