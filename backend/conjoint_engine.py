import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression

def process_conjoint(profiles_df: pd.DataFrame, ratings_df: pd.DataFrame):
    """
    Processes Traditional Ratings-Based Conjoint Analysis via OLS Regression.
    """
    profiles = profiles_df.iloc[:, 0].values
    attributes = profiles_df.columns[1:].tolist()
    
    # 1. Categorical Dummy Coding
    df_features = pd.get_dummies(profiles_df.iloc[:, 1:], drop_first=True, dtype=int)
    feature_names = df_features.columns.tolist()
    X = df_features.values
    
    resps = ratings_df.iloc[:, 0].values
    
    X_reg = []
    y_reg = []
    
    # 2. Reshape Consumer Data
    for i in range(len(resps)):
        for j, prof in enumerate(profiles):
            if prof in ratings_df.columns:
                rating = ratings_df.loc[i, prof]
                if not np.isnan(rating):
                    X_reg.append(X[j])
                    y_reg.append(rating)
                    
    X_reg = np.array(X_reg)
    y_reg = np.array(y_reg)

    baseline = float(np.mean(y_reg)) if y_reg.size else 0.0

    if X_reg.size == 0 or (X_reg.ndim == 2 and X_reg.shape[1] == 0) or y_reg.size == 0:
        return {
            "part_worth_utilities": {
                "Baseline_Intercept": baseline
            },
            "relative_importance": {attr: 0.0 for attr in attributes},
            "model_r2_accuracy": 0.0,
            "has_signal": False,
            "message": (
                "Conjoint analysis needs variation across attribute levels. "
                "The current profiles collapse into the same levels, so only the map views are informative right now."
            ),
        }
    
    # 3. OLS Utility Calculation
    reg = LinearRegression().fit(X_reg, y_reg)
    
    part_worths = {
        "Baseline_Intercept": float(reg.intercept_)
    }
    
    for i, name in enumerate(feature_names):
        part_worths[name] = float(reg.coef_[i])
        
    # 4. Relative Importance Calculation
    importance = {}
    for attr in attributes:
        attr_levels = [c for c in feature_names if c.startswith(attr)]
        utilities = [0] + [part_worths[lvl] for lvl in attr_levels]
        importance[attr] = max(utilities) - min(utilities)
        
    total_importance = sum(importance.values())
    if total_importance > 0:
        importance = {k: float((v / total_importance) * 100) for k, v in importance.items()}
        
    return {
        "part_worth_utilities": part_worths,
        "relative_importance": importance,
        "model_r2_accuracy": float(reg.score(X_reg, y_reg)),
        "has_signal": True,
        "message": "",
    }
