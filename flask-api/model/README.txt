Place your trained TensorFlow model file here:

  flask-api/model/health_model.h5

HOW TO EXPORT FROM GOOGLE COLAB:
  model.save("health_model.h5")
  # Then download from Colab Files panel

EXPECTED MODEL OUTPUT:
  shape: (4,)  →  [stress, fatigue, dehydration, anemia]
  range: 0.0 – 1.0 for each output
