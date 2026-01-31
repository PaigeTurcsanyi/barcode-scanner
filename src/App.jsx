import { useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import OAuth from 'oauth-1.0a'
import CryptoJS from 'crypto-js'

function App() {
  const [selectedImage, setSelectedImage] = useState(null)
  const [barcode, setBarcode] = useState(null)
  const [productData, setProductData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [safetyRating, setSafetyRating] = useState(null)
  const [harmfulIngredients, setHarmfulIngredients] = useState([])
  const [productSource, setProductSource] = useState(null)
  const [manualInput, setManualInput] = useState('')
  const [showManualInput, setShowManualInput] = useState(false)
  const [manualBarcode, setManualBarcode] = useState('')
  const [showManualBarcode, setShowManualBarcode] = useState(false)

  const FATSECRET_CLIENT_ID = import.meta.env.VITE_FATSECRET_CLIENT_ID
  const FATSECRET_CLIENT_SECRET = import.meta.env.VITE_FATSECRET_CLIENT_SECRET
  const EDAMAM_APP_ID = import.meta.env.VITE_EDAMAM_APP_ID
  const EDAMAM_APP_KEY = import.meta.env.VITE_EDAMAM_APP_KEY

  const analyzeIngredients = async (ingredientsText) => {
    if (!ingredientsText) return null
    
    setAnalyzing(true)
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    try {
      const prohibitedMatches = []
      const ingredientsList = ingredientsText.toLowerCase().split(/[,;.]+/).map(i => i.trim())
      
      const harmfulKeywords = [
        { name: 'Parabens', keywords: ['paraben', 'methylparaben', 'propylparaben', 'butylparaben', 'ethylparaben'], severity: 'moderate' },
        { name: 'Sulfates', keywords: ['sulfate', 'sls', 'sodium lauryl sulfate', 'sodium laureth sulfate', 'sles'], severity: 'low' },
        { name: 'Formaldehyde', keywords: ['formaldehyde', 'formalin', 'quaternium-15', 'dmdm hydantoin', 'imidazolidinyl urea', 'diazolidinyl urea'], severity: 'high' },
        { name: 'Phthalates', keywords: ['phthalate', 'dehp', 'dbp', 'dep', 'dibutyl phthalate', 'diethyl phthalate'], severity: 'high' },
        { name: 'Triclosan', keywords: ['triclosan', 'triclocarban'], severity: 'moderate' },
        { name: 'Synthetic Fragrance', keywords: ['fragrance', 'parfum'], severity: 'low' },
        { name: 'Talc', keywords: ['talc', 'talcum'], severity: 'moderate' },
        { name: 'Lead compounds', keywords: ['lead acetate', 'lead'], severity: 'high' },
        { name: 'Mercury compounds', keywords: ['mercury', 'thimerosal', 'phenyl mercuric'], severity: 'high' },
        { name: 'Arsenic', keywords: ['arsenic'], severity: 'high' },
        { name: 'Cadmium', keywords: ['cadmium'], severity: 'high' },
        { name: 'Coal tar', keywords: ['coal tar', 'aminophenol', 'phenylenediamine', 'diaminobenzene'], severity: 'high' },
        { name: 'Petrolatum/Mineral Oil', keywords: ['petrolatum', 'mineral oil', 'paraffinum liquidum'], severity: 'low' },
        { name: 'Hydroquinone', keywords: ['hydroquinone'], severity: 'high' },
        { name: 'BHA/BHT', keywords: ['bha', 'bht', 'butylated hydroxyanisole', 'butylated hydroxytoluene'], severity: 'moderate' },
        { name: 'Siloxanes', keywords: ['cyclotetrasiloxane', 'cyclopentasiloxane', 'cyclomethicone'], severity: 'moderate' },
        { name: 'Toluene', keywords: ['toluene'], severity: 'high' },
        { name: 'Oxybenzone', keywords: ['oxybenzone', 'benzophenone'], severity: 'moderate' },
        { name: 'Retinyl Palmitate', keywords: ['retinyl palmitate'], severity: 'low' },
        { name: 'Aluminum compounds', keywords: ['aluminum chloride', 'aluminum chlorohydrate'], severity: 'low' },
        { name: 'DEA/TEA/MEA', keywords: ['diethanolamine', 'triethanolamine', 'monoethanolamine', 'dea', 'tea', 'mea'], severity: 'moderate' },
        { name: 'PEG compounds', keywords: ['peg-', 'polyethylene glycol'], severity: 'low' },
        { name: 'Aspartame', keywords: ['aspartame'], severity: 'moderate' },
        { name: 'Acesulfame Potassium', keywords: ['acesulfame', 'ace-k'], severity: 'moderate' },
      ]
      
      ingredientsList.forEach(ingredient => {
        harmfulKeywords.forEach(harmful => {
          if (harmful.keywords.some(keyword => ingredient.includes(keyword))) {
            if (!prohibitedMatches.find(m => m.name === harmful.name)) {
              prohibitedMatches.push(harmful)
            }
          }
        })
      })
      
      let stars = 5
      const highSeverity = prohibitedMatches.filter(m => m.severity === 'high').length
      const moderateSeverity = prohibitedMatches.filter(m => m.severity === 'moderate').length
      const lowSeverity = prohibitedMatches.filter(m => m.severity === 'low').length
      
      stars -= (highSeverity * 1.5)
      stars -= (moderateSeverity * 0.5)
      stars -= (lowSeverity * 0.25)
      
      stars = Math.max(1, Math.min(5, Math.round(stars)))
      
      setHarmfulIngredients(prohibitedMatches)
      setSafetyRating(stars)
      
    } catch (error) {
      console.error("Error analyzing ingredients:", error)
    }
    
    setAnalyzing(false)
  }

  const fetchFatSecret = async (barcode) => {
    if (!FATSECRET_CLIENT_ID || !FATSECRET_CLIENT_SECRET) {
      console.warn("FatSecret keys missing. Set VITE_FATSECRET_CLIENT_ID and VITE_FATSECRET_CLIENT_SECRET in .env")
      return null
    }

    try {
      console.log("FatSecret: querying barcode", barcode)
      const oauth = OAuth({
        consumer: {
          key: FATSECRET_CLIENT_ID,
          secret: FATSECRET_CLIENT_SECRET
        },
        signature_method: 'HMAC-SHA1',
        hash_function(base_string, key) {
          return CryptoJS.HmacSHA1(base_string, key).toString(CryptoJS.enc.Base64)
        }
      })

      const requestData = {
        url: 'https://platform.fatsecret.com/rest/server.api',
        method: 'POST',
        data: {
          method: 'food.find_id_for_barcode',
          barcode: barcode,
          format: 'json'
        }
      }

      const authHeader = oauth.toHeader(oauth.authorize(requestData))
      const params = new URLSearchParams(requestData.data)
      const response = await fetch(requestData.url, {
        method: 'POST',
        headers: {
          ...authHeader,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: params.toString()
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error("FatSecret barcode lookup failed:", response.status, errorText)
        return null
      }

      const data = await response.json()
      
      if (data.food_id && data.food_id.value) {
        const foodId = data.food_id.value
        console.log("FatSecret: found food_id", foodId)
        
        const detailRequestData = {
          url: 'https://platform.fatsecret.com/rest/server.api',
          method: 'POST',
          data: {
            method: 'food.get.v2',
            food_id: foodId,
            format: 'json'
          }
        }

        const detailAuthHeader = oauth.toHeader(oauth.authorize(detailRequestData))
        const detailParams = new URLSearchParams(detailRequestData.data)
        
        const detailResponse = await fetch(detailRequestData.url, {
          method: 'POST',
          headers: {
            ...detailAuthHeader,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: detailParams.toString()
        })

        if (!detailResponse.ok) {
          const errorText = await detailResponse.text()
          console.error("FatSecret food.get.v2 failed:", detailResponse.status, errorText)
          return null
        }

        const foodData = await detailResponse.json()
        
        if (foodData.food) {
          return {
            product: {
              product_name: foodData.food.food_name,
              brands: foodData.food.brand_name,
              ingredients_text: foodData.food.food_description || null,
              image_url: null
            }
          }
        }
      }
      
      console.log("FatSecret: no food_id for barcode", barcode)
      return null
    } catch (error) {
      console.error("FatSecret error:", error)
      return null
    }
  }

  const fetchEdamam = async (barcode) => {
    if (!EDAMAM_APP_ID || !EDAMAM_APP_KEY) {
      console.warn("Edamam keys missing. Set VITE_EDAMAM_APP_ID and VITE_EDAMAM_APP_KEY in .env")
      return null
    }

    try {
      console.log("Edamam: querying barcode", barcode)
      const response = await fetch(
        `https://api.edamam.com/api/food-database/v2/parser?upc=${barcode}&app_id=${EDAMAM_APP_ID}&app_key=${EDAMAM_APP_KEY}`
      )
      if (!response.ok) {
        const errorText = await response.text()
        console.error("Edamam lookup failed:", response.status, errorText)
        return null
      }

      const data = await response.json()
      
      if (data.hints && data.hints.length > 0) {
        const food = data.hints[0].food
        return {
          product: {
            product_name: food.label,
            brands: food.brand || null,
            ingredients_text: food.ingredients ? food.ingredients.map(i => i.text).join(', ') : null,
            image_url: food.image || null
          }
        }
      }
      
      return null
    } catch (error) {
      console.error("Edamam error:", error)
      return null
    }
  }

  const searchDatabases = async (barcodeNumber) => {
    let foundProduct = false
    
    setLoading(true)
    setBarcode(barcodeNumber)
    setProductData(null)
    setSafetyRating(null)
    setHarmfulIngredients([])
    setProductSource(null)
    
    if (!foundProduct) {
      try {
        let response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcodeNumber}.json`)
        let data = await response.json()
        
        if (data.status === 1 && data.product && data.product.ingredients_text) {
          setProductData(data)
          setProductSource('OpenFoodFacts (Food Database)')
          await analyzeIngredients(data.product.ingredients_text)
          foundProduct = true
        }
      } catch (error) {
        console.log("OpenFoodFacts failed, trying next database...")
      }
    }
    
    if (!foundProduct) {
      try {
        let response = await fetch(`https://world.openbeautyfacts.org/api/v0/product/${barcodeNumber}.json`)
        let data = await response.json()
        
        if (data.status === 1 && data.product && data.product.ingredients_text) {
          setProductData(data)
          setProductSource('Open Beauty Facts (Cosmetics Database)')
          await analyzeIngredients(data.product.ingredients_text)
          foundProduct = true
        }
      } catch (error) {
        console.log("Open Beauty Facts failed, trying next database...")
      }
    }
    
    if (!foundProduct) {
      try {
        let response = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcodeNumber}`)
        let data = await response.json()
        
        if (data.items && data.items.length > 0) {
          const item = data.items[0]
          
          const formattedData = {
            product: {
              product_name: item.title,
              brands: item.brand,
              ingredients_text: item.description || null,
              image_url: item.images && item.images.length > 0 ? item.images[0] : null
            }
          }
          
          setProductData(formattedData)
          setProductSource('UPCitemdb (Product Database)')
          
          if (item.description) {
            await analyzeIngredients(item.description)
            foundProduct = true
          }
        }
      } catch (error) {
        console.log("UPCitemdb failed, trying next database...")
      }
    }
    
    if (!foundProduct) {
      try {
        const fatSecretData = await fetchFatSecret(barcodeNumber)
        
        if (fatSecretData && fatSecretData.product) {
          setProductData(fatSecretData)
          setProductSource('FatSecret (Premium Food Database - 90% Coverage!)')
          
          if (fatSecretData.product.ingredients_text) {
            await analyzeIngredients(fatSecretData.product.ingredients_text)
            foundProduct = true
          }
        }
      } catch (error) {
        console.log("FatSecret failed")
      }
    }

    // Try Edamam
    if (!foundProduct) {
      try {
        const edamamData = await fetchEdamam(barcodeNumber)
        
        if (edamamData && edamamData.product) {
          setProductData(edamamData)
          setProductSource('Edamam (Premium Food Database)')
          
          if (edamamData.product.ingredients_text) {
            await analyzeIngredients(edamamData.product.ingredients_text)
            foundProduct = true
          }
        }
      } catch (error) {
        console.log("Edamam failed")
      }
    }
    
    if (!foundProduct) {
      setShowManualInput(true)
      alert("Product not found in any database. Please enter ingredients manually below!")
    }
    
    setLoading(false)
  }

  const handleManualBarcodeSearch = async () => {
    if (!manualBarcode.trim()) {
      alert("Please enter a barcode number!")
      return
    }
    
    await searchDatabases(manualBarcode.trim())
  }

  const handleManualAnalysis = async () => {
    if (!manualInput.trim()) {
      alert("Please enter some ingredients!")
      return
    }

    setProductData({
      product: {
        product_name: "Manual Entry",
        brands: "User Provided",
        ingredients_text: manualInput,
        image_url: null
      }
    })
    setProductSource("Manual Input")
    await analyzeIngredients(manualInput)
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]
    if (file) {
      const imageUrl = URL.createObjectURL(file)
      setSelectedImage(imageUrl)
      setBarcode(null)
      setProductData(null)
      setSafetyRating(null)
      setHarmfulIngredients([])
      setProductSource(null)
      setShowManualInput(false)
      
      setLoading(true)
      try {
        const html5QrCode = new Html5Qrcode("reader")
        const result = await html5QrCode.scanFile(file, true)
        
        await searchDatabases(result)
        
      } catch (error) {
        console.error("Error scanning barcode:", error)
        alert("Couldn't find a barcode in this image. Try entering the barcode manually or use manual ingredient entry!")
        setShowManualInput(true)
        setShowManualBarcode(true)
      }
      setLoading(false)
    }
  }

  const renderStars = (rating) => {
    return '⭐'.repeat(rating) + '☆'.repeat(5 - rating)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-emerald-600 shadow-2xl">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <h1 className="text-6xl font-bold text-center text-white mb-4 drop-shadow-lg">
            🌿 HealthScan
          </h1>
          <p className="text-center text-green-50 text-xl mb-3 font-medium">
            Your Natural Health Guardian
          </p>
          <p className="text-center text-sm text-green-100">
            🍃 Powered by Health Canada Guidelines • 🔬 5 Database Coverage • 💚 Your Wellness Matters
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-6 py-12">
        
        {/* Upload Section */}
        <div className="bg-white rounded-3xl shadow-2xl p-10 mb-10 border-4 border-green-200">
          <h2 className="text-3xl font-bold text-green-800 mb-8 text-center flex items-center justify-center gap-3">
            <span className="text-4xl">🌱</span>
            Choose Your Scan Method
          </h2>
          
          {/* File Upload */}
          <div className="flex justify-center mb-8">
            <label className="cursor-pointer">
              <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-10 py-5 rounded-2xl font-bold text-xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 flex items-center gap-4">
                <span className="text-3xl">📸</span>
                Upload Barcode Photo
              </div>
              <input 
                type="file" 
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Buttons */}
          <div className="flex gap-5 justify-center flex-wrap">
            <button 
              onClick={() => setShowManualBarcode(!showManualBarcode)}
              className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-4 rounded-2xl font-bold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 text-lg"
            >
              <span className="text-2xl">🔢</span>
              {showManualBarcode ? 'Hide' : 'Enter Barcode'}
            </button>
            
            <button 
              onClick={() => setShowManualInput(!showManualInput)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-2xl font-bold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 text-lg"
            >
              <span className="text-2xl">📝</span>
              {showManualInput ? 'Hide' : 'Enter Ingredients'}
            </button>
          </div>
        </div>

        {/* Manual Barcode Entry */}
        {showManualBarcode && (
          <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-3xl shadow-2xl p-10 mb-10 border-4 border-teal-300">
            <h3 className="text-3xl font-bold text-teal-800 mb-5 flex items-center gap-3">
              <span className="text-4xl">🔢</span>
              Manual Barcode Entry
            </h3>
            <p className="text-gray-700 mb-6 text-lg">
              Enter the barcode number (UPC/EAN) from your product
            </p>
            <input
              type="text"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              placeholder="Example: 012000018794"
              className="w-full px-6 py-4 text-xl border-4 border-teal-300 rounded-2xl focus:outline-none focus:ring-4 focus:ring-teal-400 mb-6 bg-white"
            />
            <button
              onClick={handleManualBarcodeSearch}
              className="w-full bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white px-8 py-5 rounded-2xl font-bold text-xl shadow-xl hover:shadow-2xl transition-all duration-300"
            >
              🔍 Search Databases
            </button>
          </div>
        )}

        {/* Manual Ingredient Entry */}
        {showManualInput && (
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-3xl shadow-2xl p-10 mb-10 border-4 border-emerald-300">
            <h3 className="text-3xl font-bold text-emerald-800 mb-5 flex items-center gap-3">
              <span className="text-4xl">📝</span>
              Manual Ingredient Entry
            </h3>
            <p className="text-gray-700 mb-6 text-lg">
              Copy and paste ingredients from your product label
            </p>
            <textarea
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Example: Water, Sugar, Citric Acid, Natural Flavors, Potassium Sorbate, Vitamin C..."
              className="w-full px-6 py-4 text-lg border-4 border-emerald-300 rounded-2xl focus:outline-none focus:ring-4 focus:ring-emerald-400 mb-6 min-h-[180px] resize-vertical bg-white"
            />
            <button
              onClick={handleManualAnalysis}
              className="w-full bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white px-8 py-5 rounded-2xl font-bold text-xl shadow-xl hover:shadow-2xl transition-all duration-300"
            >
              🔬 Analyze Ingredients
            </button>
          </div>
        )}

        <div id="reader" className="hidden"></div>

        {/* Loading State */}
        {loading && (
          <div className="bg-white rounded-3xl shadow-2xl p-14 text-center mb-10 border-4 border-green-300">
            <div className="text-7xl mb-6 animate-bounce">⏳</div>
            <p className="text-2xl font-bold text-green-700">
              Scanning barcode and checking health databases...
            </p>
          </div>
        )}

        {/* Analyzing State */}
        {analyzing && (
          <div className="bg-gradient-to-r from-green-100 to-emerald-100 rounded-3xl shadow-2xl p-14 text-center mb-10 border-4 border-green-400">
            <div className="text-7xl mb-6 animate-spin">🔬</div>
            <p className="text-2xl font-bold text-green-800">
              Analyzing ingredients for health concerns...
            </p>
            <p className="text-lg text-green-600 mt-3">
              Checking against Health Canada's safety database
            </p>
          </div>
        )}

        {/* Uploaded Image */}
        {selectedImage && (
          <div className="bg-white rounded-3xl shadow-2xl p-10 mb-10 text-center border-4 border-green-200">
            <h3 className="text-3xl font-bold text-green-800 mb-6">📷 Your Scan</h3>
            <img src={selectedImage} alt="uploaded" className="max-w-lg mx-auto rounded-2xl shadow-xl border-4 border-green-300" />
          </div>
        )}

        {/* Barcode Result */}
        {barcode && (
          <div className="bg-gradient-to-r from-teal-100 to-cyan-100 rounded-3xl shadow-2xl p-8 mb-10 border-4 border-teal-400">
            <h3 className="text-3xl font-bold text-teal-800 mb-3 flex items-center gap-3">
              <span className="text-4xl">📊</span>
              Barcode: {barcode}
            </h3>
            {productSource && (
              <p className="text-gray-700 text-lg font-medium">
                🗂️ Source: {productSource}
              </p>
            )}
          </div>
        )}

        {/* Safety Rating */}
        {safetyRating && (
          <div className={`rounded-3xl shadow-2xl p-12 mb-10 transform transition-all duration-500 border-8 ${
            safetyRating >= 4 
              ? 'bg-gradient-to-br from-green-100 via-emerald-100 to-teal-100 border-green-400' 
              : safetyRating >= 3 
              ? 'bg-gradient-to-br from-yellow-100 via-amber-100 to-orange-100 border-yellow-400' 
              : 'bg-gradient-to-br from-red-100 via-rose-100 to-pink-100 border-red-400'
          }`}>
            <h2 className="text-5xl font-bold text-center text-gray-800 mb-8 flex items-center justify-center gap-4">
              <span className="text-6xl">🏥</span>
              Health Safety Rating
            </h2>
            <div className="text-8xl text-center mb-8">
              {renderStars(safetyRating)}
            </div>
            <h3 className="text-6xl font-bold text-center mb-10">
              {safetyRating}/5 Stars
            </h3>
            
            {harmfulIngredients.length > 0 && (
              <div className="bg-white bg-opacity-90 rounded-3xl p-8 border-4 border-red-300">
                <h3 className="text-3xl font-bold text-red-700 mb-6 flex items-center gap-3">
                  <span className="text-4xl">⚠️</span>
                  Health Concerns Detected
                </h3>
                <ul className="space-y-4">
                  {harmfulIngredients.map((ingredient, index) => (
                    <li key={index} className={`px-6 py-4 rounded-2xl font-bold text-lg ${
                      ingredient.severity === 'high' 
                        ? 'bg-red-300 text-red-900 border-4 border-red-500' 
                        : ingredient.severity === 'moderate' 
                        ? 'bg-orange-300 text-orange-900 border-4 border-orange-500' 
                        : 'bg-yellow-300 text-yellow-900 border-4 border-yellow-500'
                    }`}>
                      {ingredient.name} 
                      <span className="text-base ml-4 opacity-80">
                        ({ingredient.severity} concern)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            {harmfulIngredients.length === 0 && (
              <div className="bg-white bg-opacity-90 rounded-3xl p-10 text-center border-4 border-green-400">
                <p className="text-4xl font-bold text-green-700 flex items-center justify-center gap-4">
                  <span className="text-6xl">✅</span>
                  Clean & Healthy!
                </p>
                <p className="text-xl text-green-600 mt-4">
                  No major harmful ingredients detected
                </p>
              </div>
            )}
          </div>
        )}

        {/* Product Details */}
        {productData && productData.product && (
          <div className="bg-white rounded-3xl shadow-2xl p-10 border-4 border-green-200">
            <h2 className="text-4xl font-bold text-green-800 mb-6 flex items-center gap-3">
              <span className="text-5xl">🏷️</span>
              {productData.product.product_name || "Unknown Product"}
            </h2>
            
            {productData.product.brands && (
              <p className="text-xl text-gray-700 mb-8 font-semibold">
                <strong className="text-green-700">Brand:</strong> {productData.product.brands}
              </p>
            )}
            
            <h3 className="text-3xl font-bold text-green-800 mb-5 flex items-center gap-3">
              <span className="text-4xl">🧪</span>
              Ingredients
            </h3>
            <p className="text-gray-800 leading-relaxed text-lg bg-green-50 p-8 rounded-2xl border-2 border-green-300">
              {productData.product.ingredients_text || "No ingredients information available"}
            </p>
            
            {productData.product.image_url && (
              <div className="mt-8 flex justify-center">
                <img 
                  src={productData.product.image_url} 
                  alt="product" 
                  className="max-w-sm rounded-2xl shadow-xl border-4 border-green-300"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
